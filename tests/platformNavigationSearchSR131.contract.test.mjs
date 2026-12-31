import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { searchNavigationEntries, sectionStartDestination } from "../src/lib/platformNavigationSearch.mjs";
import { navigationSections } from "../src/config/navigation.js";
import { filterNavigationForAccess, flattenNavigation, canAccessRoute, getEntitlementsForPlan, canViewAdvancedNavigation } from "../src/lib/entitlements.js";
import { navigationEntryMatches } from "../src/lib/politicalNarrativeNavigation.js";
const read = p => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const fixture = [
  {to:"/other", label:"Operations", description:"see campaign finance"},
  {to:"/campaign-finance", label:"Campaign Finance"},
  {to:"/candidates", label:"Candidates", keywords:"candidate intelligence", section:"Research"},
  {to:"/other", label:"duplicate"},
  {to:"/narrative", label:"Political & Narrative Intelligence"}
];
test("rank exact page titles before descriptions; token order, punctuation and case are flexible", () => {
  assert.equal(searchNavigationEntries(fixture,"campaign finance").results[0].to,"/campaign-finance");
  assert.equal(searchNavigationEntries(fixture,"FINANCE   campaign").results[0].to,"/campaign-finance");
  assert.equal(searchNavigationEntries(fixture,"political and narrative").results[0].to,"/narrative");
  assert.equal(searchNavigationEntries(fixture,"research candidate").results[0].to,"/candidates");
  assert.equal(searchNavigationEntries([{to:"/x",label:"Café Finance"}],"cafe").total,1);
});
test("no matches, blank punctuation, deduplication, deterministic tie order and true bounded count", () => {
  for (const query of ["","   "," !!! ","absent","finance nonexistent"]) assert.deepEqual(searchNavigationEntries(fixture,query),{total:0,results:[]});
  const many=Array.from({length:25}, (_,i)=>({to:"/p"+i,label:"Report"}));
  const {total,results}=searchNavigationEntries([...many,many[0]],"report");
  assert.equal(total,25);assert.deepEqual(results,many.slice(0,12));
});
test("section shortcuts may use only a displayed destination, never an inaccessible configured default", () => {
  assert.equal(sectionStartDestination({startAt:"/a",items:[{to:"/b"}]}),"/b");
  assert.equal(sectionStartDestination({startAt:"/a",items:[{to:"/b"},{to:"/a"}]}),"/a");
  assert.equal(sectionStartDestination({startAt:"/a",items:[]}),null);
  assert.equal(sectionStartDestination({startAt:"/admin",items:[{to:"/narrative-intelligence",routeAliases:["/narrative-intelligence"]}]}),"/narrative-intelligence");
});
const accessFor=(role,planTier,entitlements=getEntitlementsForPlan(planTier))=>({user:{role},planTier,entitlementSet:new Set(entitlements)});
const discovery=access=>filterNavigationForAccess(navigationSections,{...access,navigationMode:canViewAdvancedNavigation(access.user)?"all":"core"});
test("actual catalog across roles, tiers and empty entitlement sets: every returned destination passes the original access policy", () => {
 for(const role of ["user","analyst","executive","admin","firm_admin","platform_operator","platform_admin","super_admin"]) {
  for(const tier of ["free","starter","pro","enterprise"]) {
   for(const entitlements of [getEntitlementsForPlan(tier),[]]){
    const access=accessFor(role,tier,entitlements);
    const groups=discovery(access);
    const flattened=flattenNavigation(groups);
    for(const group of groups){
      const start=sectionStartDestination(group);
      assert(group.items.some(item=>item.to===start));
      assert(canAccessRoute({...access,pathname:start}),role+" "+tier+" "+start);
    }
    for(const item of flattened) assert(canAccessRoute({...access,pathname:item.to}),role+" "+tier+" "+item.to);
    for(const query of ["admin","billing","candidate","narrative","finance","report"]) {
      for(const item of searchNavigationEntries(flattened,query).results) {
        assert(flattened.includes(item));assert(canAccessRoute({...access,pathname:item.to}));
      }
    }
   }
  }
 }
});
test("advanced discovery works for eligible accounts without exposing advanced routes to standard users", () => {
 const owner=accessFor("platform_admin","free",[]);
 const core=flattenNavigation(filterNavigationForAccess(navigationSections,{...owner,navigationMode:"core"}));
 const all=flattenNavigation(discovery(owner));
 const extra=all.find(item=>item.visibility==="advanced"&&!core.some(x=>x.to===item.to));
 assert(extra,"expected an existing advanced destination");
 assert(searchNavigationEntries(all,extra.label).results.some(item=>item.to===extra.to));
 const standard=accessFor("analyst","enterprise");
 const standardCore=flattenNavigation(filterNavigationForAccess(navigationSections,{...standard,navigationMode:"core"}));
 assert.deepEqual(flattenNavigation(discovery(standard)),standardCore);
 const firm=accessFor("firm_admin","enterprise");
 assert(!flattenNavigation(discovery(firm)).some(x=>x.to==="/admin/beta-access"));
 assert(flattenNavigation(discovery(owner)).some(x=>x.to==="/admin/beta-access"));
});
test("news-only and all-only subscriptions keep one existing authorized narrative destination", () => {
 for(const [entitlement,allowed,denied] of [
  ["narrative_intelligence","/narrative-intelligence","/political-signals"],
  ["political_signals","/political-signals","/narrative-intelligence"]
 ]){
  const access=accessFor("analyst","starter",[entitlement]);
  const found=searchNavigationEntries(flattenNavigation(discovery(access)),"political narrative").results.filter(item=>item.navigationId==="political-narrative-intelligence");
  assert.equal(found.length,1);assert.equal(found[0].to,allowed);
  assert(navigationEntryMatches(found[0],allowed));assert(!navigationEntryMatches(found[0],denied));
 }
});
test("actual AppShell uses filtered discovery for search and current labels, and only visible links for section starts", () => {
 const shell=read("src/components/AppShell.jsx");
 assert.match(shell,/discoveryNavigation = useMemo\(\s*\(\) => filterNavigationForAccess\(navigationSections/);
 assert.match(shell,/navigationMode: canViewAllPages \? "all" : "core"/);
 assert.match(shell,/flattenNavigation\(discoveryNavigation\)/);
 assert.match(shell,/searchNavigationEntries\(visibleFlattenedNavigation, query\)/);
 assert.match(shell,/discoveryNavigation\.find\(/);
 assert.match(shell,/to=\{sectionStartDestination\(section\)\}/);
 assert.doesNotMatch(shell,/to=\{section\.startAt\}/);
 assert.match(shell,/canAccessRoute\("\/executive-workspace"\)/);
 assert.match(shell,/canAccessRoute\("\/notifications"\)/);
 assert.match(shell,/canAccessRoute\("\/billing"\)/);
 assert.match(shell,/canAccessRoute\("\/campaign-operations-studio"\)/);
 assert.equal((shell.match(/to=\{navigationDestination\(item, location\.pathname\)\}/g)||[]).length,2);
});
test("shell has an accessible page finder, bounded result feedback, mobile controls and route-change cleanup", () => {
 const shell=read("src/components/AppShell.jsx");
 assert.match(shell,/aria-label="Find a platform page"/);
 assert.match(shell,/role="status"/);
 assert.match(shell,/No available pages match/);
 assert.match(shell,/searchResults\.total > searchResults\.results\.length/);
 assert.match(shell,/navigate\(searchResults\.results\[0\]\.to\)/);
 assert.match(shell,/event\.nativeEvent\?\.isComposing/);
 assert.match(shell,/onKeyDown=\{closeSearch\}/);
 assert.match(shell,/aria-expanded=\{mobileOpen\}/);
 assert.match(shell,/aria-expanded=\{openMenu === section\.label\}/);
 assert.match(shell,/accountTools\(false\)/);
 assert.match(shell,/accountTools\(true\)/);
 assert.match(shell,/mobileMenuRef\.current\?\.focus\(\)/);
 assert.match(shell,/overscroll-behavior: contain/);
 assert.match(shell,/\[location\.key\]/);
 assert.match(shell,/EntitlementRouteGuard>\s*<WorkflowGuide \/>\s*<Outlet \/>/);
 const css=shell.split("<style>{`")[1].split("`}</style>")[0];
 assert.equal((css.match(/\{/g)||[]).length,(css.match(/\}/g)||[]).length);
});
