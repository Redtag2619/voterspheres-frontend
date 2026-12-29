import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { navigationSections, flattenedNavigation } from "../src/config/navigation.js";
import { filterNavigationForAccess, flattenNavigation, canAccessRoute, getRouteRule } from "../src/lib/entitlements.js";
import {
  ALL_SIGNALS_PATH, NEWS_NARRATIVE_PATH, POLITICAL_NARRATIVE_LABEL,
  isPoliticalNarrativeEntry, navigationEntryMatches, navigationDestination,
  resolvePoliticalNarrativeEntry, expandPoliticalNarrativeTourEntries
} from "../src/lib/politicalNarrativeNavigation.js";
import { getTourSteps } from "../src/config/platformTourSteps.js";

const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const original=JSON.parse(read("tests/fixtures/ni14NavigationBaseline.json"));
const oldPaths=[ALL_SIGNALS_PATH,NEWS_NARRATIVE_PATH];
const scopeEntitlements=["political_signals","narrative_intelligence"];
const user={role:"analyst"};
const visible=(list,planTier="starter",role=user)=>filterNavigationForAccess(navigationSections,{planTier,user:role,entitlementSet:new Set(list),navigationMode:"core"});
const entries=nav=>flattenNavigation(nav).filter(isPoliticalNarrativeEntry);
const one=list=>{assert.equal(list.length,1);return list[0];};
test("Research menu contains one unified item; all other routes and section metadata preserved",()=>{
 const oldFlat=original.flatMap(g=>g.items);
 const newFlat=navigationSections.flatMap(g=>g.items);
 assert.equal(newFlat.length,oldFlat.length-1);
 assert.equal(newFlat.filter(x=>x.to===NEWS_NARRATIVE_PATH).length,0);
 assert.equal(new Set(newFlat.map(x=>x.to)).size,newFlat.length);
 assert.deepEqual(navigationSections.map(({items,...g})=>g),original.map(({items,...g})=>g));
 for(const group of original){
  const result=navigationSections.find(g=>g.label===group.label);
  assert.deepEqual(result.items.filter(x=>!isPoliticalNarrativeEntry(x)),group.items.filter(x=>!oldPaths.includes(x.to)));
 }
 const research=navigationSections.find(g=>g.label==="Research");
 const combined=one(research.items.filter(isPoliticalNarrativeEntry));
 assert.equal(combined.label,POLITICAL_NARRATIVE_LABEL);
 assert.equal(combined.to,ALL_SIGNALS_PATH);
 assert.deepEqual(combined.routeAliases,oldPaths);
 assert.match(combined.keywords,/political signals/);assert.match(combined.keywords,/narrative intelligence/);
 assert.equal(one(flattenedNavigation.filter(isPoliticalNarrativeEntry)).section,"Research");
});
test("both permissions show one item and default to All Signals, with both authorized aliases",()=>{
 const item=one(entries(visible(scopeEntitlements)));
 assert.equal(item.to,ALL_SIGNALS_PATH);assert.deepEqual(item.routeAliases,oldPaths);
 for(const path of oldPaths){assert.equal(navigationEntryMatches(item,path),true);assert.equal(navigationDestination(item,path),path);}
 assert.equal(navigationDestination(item,"/candidates"),ALL_SIGNALS_PATH);
});
test("news-only account opens News & Narratives and does not receive All Signals permission",()=>{
 const nav=visible(["narrative_intelligence"]),item=one(entries(nav));
 assert.equal(item.to,NEWS_NARRATIVE_PATH);assert.deepEqual(item.routeAliases,[NEWS_NARRATIVE_PATH]);
 assert.equal(navigationEntryMatches(item,ALL_SIGNALS_PATH),false);
 assert.equal(navigationDestination(item,ALL_SIGNALS_PATH),NEWS_NARRATIVE_PATH);
 assert.equal(nav.find(x=>x.label==="Research").startAt,NEWS_NARRATIVE_PATH);
 assert.equal(canAccessRoute({pathname:ALL_SIGNALS_PATH,user,planTier:"starter",entitlementSet:new Set(["narrative_intelligence"])}),false);
});
test("all-only access preserves political view and withholds the news alias",()=>{
 const item=one(entries(visible(["political_signals"])));
 assert.equal(item.to,ALL_SIGNALS_PATH);assert.deepEqual(item.routeAliases,[ALL_SIGNALS_PATH]);
 assert.equal(navigationEntryMatches(item,NEWS_NARRATIVE_PATH),false);
 assert.equal(canAccessRoute({pathname:NEWS_NARRATIVE_PATH,user,planTier:"starter",entitlementSet:new Set(["political_signals"])}),false);
});
test("firm administrators obey subscriptions; platform administrators retain full access",()=>{
 assert.equal(entries(visible([])).length,0);
 assert.equal(entries(visible(scopeEntitlements,"free")).length,0);

 for(const role of ["admin","firm_admin"]){
  assert.equal(entries(visible([],"free",{role})).length,0);
  assert.equal(entries(visible(scopeEntitlements,"free",{role})).length,0);
  assert.equal(entries(visible([],"starter",{role})).length,0);

  const entitled=one(entries(visible(scopeEntitlements,"starter",{role})));
  assert.deepEqual(entitled.routeAliases,oldPaths);
 }

 for(const role of ["platform_admin","super_admin"]){
  const item=one(entries(visible([],"free",{role})));
  assert.deepEqual(item.routeAliases,oldPaths);
 }
});
test("original route rules remain separate; untrusted aliases cannot change navigation",()=>{
 assert.equal(getRouteRule(ALL_SIGNALS_PATH).entitlement,"political_signals");
 assert.equal(getRouteRule(NEWS_NARRATIVE_PATH).entitlement,"narrative_intelligence");
 const entry=one(flattenedNavigation.filter(isPoliticalNarrativeEntry));
 const result=resolvePoliticalNarrativeEntry({...entry,routeAliases:["/admin/alerts","https://example.org"]},x=>x===NEWS_NARRATIVE_PATH);
 assert.deepEqual(result.routeAliases,[NEWS_NARRATIVE_PATH]);
 assert.equal(navigationEntryMatches(result,"/admin/alerts"),false);
 assert.equal(navigationEntryMatches(result,"/narrative-intelligence-other"),false);
 assert.equal(navigationEntryMatches(result,"/narrative-intelligence/"),true);
 assert.equal(resolvePoliticalNarrativeEntry(entry,()=>false),null);
});
test("filtering other destinations retains original access and order across plan/role matrix",()=>{
 for(const role of ["analyst","admin","platform_admin","executive"]){
  for(const planTier of ["free","starter","pro","enterprise"]){
   for(const navigationMode of ["core","all"]){
    const access={user:{role},planTier,navigationMode,entitlementSet:new Set(["political_signals","narrative_intelligence","candidate_intelligence","billing","dashboard","platform_tour","finance_intelligence","narrative_response","campaign_operations"])};
    // Evaluate the original data with the new filter; it has no consolidated metadata,
    // so it follows the original per-route processing branch.
    const before=flattenNavigation(filterNavigationForAccess(original,access)).filter(x=>!oldPaths.includes(x.to));
    const after=flattenNavigation(filterNavigationForAccess(navigationSections,access)).filter(x=>!isPoliticalNarrativeEntry(x));
    assert.deepEqual(after,before);
   }
  }
 }
});
test("both original application routes, guards and shared tab links remain present",()=>{
 const app=read("src/App.jsx"),ui=read("src/pages/PoliticalNarrativeIntelligence.jsx"),guard=read("src/components/EntitlementRouteGuard.jsx");
 assert.match(app,/<Route path="\/political-signals" element=\{<LivePoliticalSignals \/>\} \/>/);
 assert.match(app,/<Route path="\/narrative-intelligence" element=\{<NewsNarrativeIntelligence \/>\} \/>/);
 assert.match(guard,/canAccessRoute\(location\.pathname\)/);
 assert.match(ui,/\(scope==="all"\|\|cap\?\.all_signals\)&&<Link to="\/political-signals"/);
 assert.match(ui,/\(news\|\|cap\?\.news_narratives\)&&<Link to="\/narrative-intelligence"/);
 assert.match(ui,/api\.newsNarrativeDirectory\(params,controller\.signal\):api\.politicalSignalDirectory\(params,controller\.signal\)/);
 assert.match(ui,/cap\?\.manual_signal:cap\?\.import_news/);
});
test("desktop mobile and current-page labels use authorized alias matching",()=>{
 const shell=read("src/components/AppShell.jsx");
 assert.equal((shell.match(/navigationEntryMatches\(item, location\.pathname\)/g)||[]).length,2);
 assert.equal((shell.match(/to=\{navigationDestination\(item, location\.pathname\)\}/g)||[]).length,2);
 assert.match(shell,/filterNavigationForAccess\(navigationSections/);
 assert.match(shell,/className=\{\(\{ isActive \}\) =>\s*cx\("vs-dropdown-link", isActive && "active"\)/);
});
test("tour retains both existing views and targets actual shared interface sections",()=>{
 const combined=one(flattenedNavigation.filter(isPoliticalNarrativeEntry));
 assert.deepEqual(expandPoliticalNarrativeTourEntries(combined).map(x=>x.to),oldPaths);
 for(const mode of ["platform","admin"]){
  const steps=getTourSteps(mode);
  for(const path of oldPaths){
   assert.equal(steps.filter(x=>x.route===path&&!x.sectionDetail&&!x.id.endsWith("-chapter")).length,1);
   const details=steps.filter(x=>x.route===path&&x.sectionDetail);
   assert.equal(details.length,2);
   for(const part of details){
    const id=part.target.selector.match(/data-tour='([^']+)'/)[1];
    assert.ok(read("src/pages/PoliticalNarrativeIntelligence.jsx").includes('data-tour="'+id+'"'));
   }
  }
 }
});
test("Campaign Overview palette uses shared section and button classes, neutral metrics and matching link colors",()=>{
 const css=read("src/pages/styles/PoliticalNarrativeIntelligence.css"),ui=read("src/pages/PoliticalNarrativeIntelligence.jsx");
 assert.match(ui,/className="vs-section-card ni13-panel"/);
 assert.match(ui,/className="vs-section-title"/);
 assert.match(ui,/const button = "vs-button vs-button-secondary"/);
 assert.match(ui,/const primaryButton = "vs-button vs-button-primary"/);
 assert.match(css,/\.ni13-metric strong \{[^}]*color: inherit;[^}]*font-size: 26px/);
 assert.match(css,/\.ni13 a \{ color: #60a5fa; text-decoration: underline; text-underline-offset: 3px/);
 assert.match(css,/background: var\(--vs-bg-secondary,#101b30\); color: var\(--vs-text,#e2e8f0\)/);
 assert.match(css,/--ni-muted: var\(--vs-text-muted,#b8c4d4\)/);
 assert.match(css,/border: 1px solid rgba\(148,163,184,\.24\); border-radius: 12px; padding: 16px/);
 assert.doesNotMatch(css,/--ni-orange|ni14-primary|ni14-secondary|linear-gradient/);
 assert.match(ui,/className=\{primaryButton\} type="submit">Apply filters/);
 assert.match(ui,/className="ni13-source-link" href=\{url\} target="_blank" rel="noopener noreferrer"/);
});
test("theme is page scoped with visible amber focus, responsive layout and preserved stored severity colors",()=>{
 const css=read("src/pages/styles/PoliticalNarrativeIntelligence.css");
 assert.match(css,/\.ni13-high,\.ni13-critical \{ color: #ffc0c7; background: #3b202c/);
 assert.match(css,/:focus-visible[^}]*outline: 2px solid #fbbf24; outline-offset: 4px/);
 assert.match(css,/\.ni13-tabs a\[aria-current=page\] \{ border-color: #60a5fa/);
 assert.match(css,/\.ni13-signal \{[^}]*padding: 14px 0; border-bottom: 1px solid rgba\(148,163,184,\.22\)/);
 assert.match(css,/@media\(max-width:620px\)/);
 assert.doesNotMatch(css,/(^|\})\s*(?:body|:root|html|\.vs-button|\.vs-section-card)\b/);
});
