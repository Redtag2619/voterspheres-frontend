import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {journeyAccess,journeyPhase,journeySteps,savedOpportunityProgress,stageGuidance} from '../src/lib/researchOpportunityJourney.js';
import {navigationSections} from '../src/config/navigation.js';
import {canAccessRoute,filterNavigationForAccess,getEntitlementsForPlan} from '../src/lib/entitlements.js';
import {PERMISSIONS} from '../src/lib/permissions.js';
const access=(role,planTier)=>({user:{role},planTier,entitlementSet:new Set(getEntitlementsForPlan(planTier))});
const internal=['/admin/enterprise-leads','/admin/beta-access','/admin/candidate-profiles','/launch-data-seeder'];
test('journey distinguishes research, creation, saved management and assignment routes',()=>{
 assert.equal(journeyPhase('/candidates'),'research'); assert.equal(journeyPhase('/vendors'),'research');
 assert.equal(journeyPhase('/revenue-pipeline/opportunities/new'),'create');
 assert.equal(journeyPhase('/revenue-pipeline/opportunities/14'),'manage');
 assert.equal(journeyPhase('/command-center'),'assign'); assert.equal(journeyPhase('/admin/enterprise-leads'),null);
});
test('ordinary Starter users can research and read the guide, but cannot enter opportunities',()=>{
 const a=access('user','starter'); assert(journeyAccess(a,journeySteps[0]).allowed);
 assert(canAccessRoute({...a,pathname:'/research-to-opportunity'}));
 for(const step of journeySteps.slice(1))assert(!journeyAccess(a,step).allowed);
});
test('Professional analysts retain Command Center access but Enterprise is required for pipeline',()=>{
 const a=access('analyst','pro');assert(journeyAccess(a,journeySteps[2]).allowed);
 assert(!journeyAccess(a,journeySteps[1]).allowed);
 assert(!canAccessRoute({...a,pathname:'/revenue-pipeline/opportunities/new'}));
});
test('Enterprise plan alone does not grant role permissions',()=>{
 assert(!journeyAccess(access('user','enterprise'),journeySteps[1]).allowed);
 const a=access('analyst','enterprise'); assert(journeyAccess(a,journeySteps[1]).allowed);
 assert(!journeyAccess(a,{path:'/vendors',permission:PERMISSIONS.VIEW_VENDORS}).allowed);
 assert(!journeyAccess(null,journeySteps[0]).allowed);
});
test('navigation starts with the work sequence and preserves firm administrative boundaries',()=>{
 assert.deepEqual(navigationSections.slice(0,5).map(g=>g.label),['Start here','Research','Opportunities','Execution','Reports & clients']);
 const entries=navigationSections.flatMap(g=>g.items);assert.equal(new Set(entries.map(e=>e.to)).size,entries.length);
 for(const mode of ['core','all']){
  const nav=filterNavigationForAccess(navigationSections,{...access('admin','enterprise'),navigationMode:mode}).flatMap(g=>g.items);
  assert(nav.some(e=>e.to==='/admin/firm-users'));assert(nav.some(e=>e.to==='/admin/firm-invites'));
  for(const path of internal)assert(!nav.some(e=>e.to===path));
 }
});
test('saved progress is computed from persisted opportunity data and does not infer a win',()=>{
 assert.deepEqual(savedOpportunityProgress(null),[]);
 const result=savedOpportunityProgress({opportunity:{deal_id:5,owner_user_id:7,stage:'proposal',next_step:'Call'},tasks:[]});
 assert.deepEqual(result.map(s=>s.done),[true,true,true,false,false]);
 for(const stage of ['won','lost'])assert(savedOpportunityProgress({opportunity:{deal_id:5,stage},tasks:[{id:1}]}).at(-1).done);
 assert.equal(savedOpportunityProgress({opportunity:{deal_id:5,stage:'qualified',next_step:'   '}})[2].done,false);
 assert.match(stageGuidance.won,/confirmed agreement/);
});
test('guide and workspace do not create background writes or substitute sources',()=>{
 const read=p=>fs.readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
 const guide=read('pages/ResearchToOpportunity.jsx');assert.doesNotMatch(guide,/api\.(post|put|delete)|localStorage|sessionStorage/);
 assert.match(guide,/does not imply continuous monitoring/);
 const workspace=read('pages/OpportunityWorkspace.jsx');assert.match(workspace,/savedOpportunityProgress\(data\)/);
 assert.match(workspace,/revision:data.opportunity.revision/);assert.match(workspace,/review_source_hash/);
 assert.match(workspace,/disabled=\{!editable\|\|busy\}/);
});
test('new guide route is nested within dashboard role permission and existing shell auth',()=>{
 const app=fs.readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
 assert.match(app, /RequirePermission permissions=\{\[PERMISSIONS.VIEW_DASHBOARD\]\}[^]*?<Route path="\/research-to-opportunity"/);
 assert.match(app,/canAccessAdministration\(user/);
});
