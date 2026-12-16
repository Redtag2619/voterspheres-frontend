import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {navigationSections} from '../src/config/navigation.js';
import {clientJourneyNavigation} from '../src/config/clientJourneyNavigation.js';
import {filterNavigationForAccess,getEntitlementsForPlan} from '../src/lib/entitlements.js';
const before=JSON.parse(fs.readFileSync(new URL('./fixtures/clientJourneyNavigation.before.json',import.meta.url),'utf8'));
const flatten=groups=>groups.flatMap(g=>g.items);
const original=flatten(before),current=flatten(navigationSections);
const sectionFor=path=>navigationSections.find(g=>g.items.some(e=>e.to===path))?.label;
test('all 76 destinations are retained exactly once with existing route and access metadata',()=>{
 assert.equal(current.length,76);assert.equal(new Set(current.map(e=>e.to)).size,76);
 assert.deepEqual(current.map(e=>e.to).sort(),original.map(e=>e.to).sort());
 for(const old of original){const entry=current.find(e=>e.to===old.to);for(const key of ['to','label','featured','visibility','adminOnly','keywords'])assert.equal(entry[key],old[key],old.to+': '+key);}
});
test('polling and public research, finance, signals, forecasts and specialist analysis are under Research',()=>{
 for(const path of ['/executive-polling-intelligence','/fundraising','/donors','/political-signals','/narrative-intelligence','/endorsements','/dark-money-exposure','/coalitions','/forecast','/predictive-campaign-simulation','/national-political-digital-twin','/influence','/executive-ai-command-platform','/search'])assert.equal(sectionFor(path),'Research',path);
});
test('consulting business, revenue, pipeline and advisory tools are under Opportunities',()=>{
 for(const path of ['/business-suite','/revenue-intelligence','/revenue-pipeline','/opportunity-engine','/campaign-opportunity-heatmap','/strategy','/strategic-advisor','/executive-decision-intelligence'])assert.equal(sectionFor(path),'Opportunities',path);
});
test('operational response, tasks, geography and delivery are grouped under Execution',()=>{
 for(const path of ['/command-center','/task-ownership','/mission-control','/war-room','/state-operations','/state-operations-map','/operations-map','/national-command','/mailops','/notifications','/narrative-response','/signal-matching','/autonomous-campaign-operations'])assert.equal(sectionFor(path),'Execution',path);
});
test('daily overviews and deliverables stay easy to find; diagnostics are not research feeds',()=>{
 for(const path of ['/research-to-opportunity','/executive-workspace','/campaign-workspace/overview','/executive-intelligence'])assert.equal(sectionFor(path),'Start here');
 for(const path of ['/intelligence-reports','/report-exports','/client-portal-admin'])assert.equal(sectionFor(path),'Reports & clients');
 assert.deepEqual(navigationSections.find(g=>g.label==='More tools').items.map(e=>e.to),['/billing','/dashboard','/live-intelligence-layer','/live-data-refresh']);
});
test('relocation preserves accessible destination sets for client/platform roles, every plan and navigation mode',()=>{
 const paths=groups=>flatten(groups).map(e=>e.to).sort();
 for(const role of ['user','analyst','strategist','mailops','admin','firm_admin','platform_admin','unknown'])for(const planTier of ['free','starter','pro','enterprise'])for(const navigationMode of ['core','all']){
  const access={user:{role},planTier,entitlementSet:new Set(getEntitlementsForPlan(planTier)),navigationMode};
  assert.deepEqual(paths(filterNavigationForAccess(navigationSections,access)),paths(filterNavigationForAccess(before,access)),`${role}/${planTier}/${navigationMode}`);
 }
});
test('administration group and existing advanced visibility are unchanged',()=>{
 assert.deepEqual(navigationSections.find(g=>g.adminOnly),before.find(g=>g.adminOnly));
 for(const old of original.filter(e=>e.visibility==='advanced'))assert.equal(current.find(e=>e.to===old.to).visibility,'advanced');
});
test('unexpected future tools are retained and source sections are never mutated',()=>{
 const input=structuredClone(before);input.find(g=>g.label==='More tools').items.push({to:'/future-tool',label:'Future tool',visibility:'advanced',adminOnly:false});
 const copy=structuredClone(input);
 const item=(label,to,description,options={})=>({label,to,description,...options});
 const section=(label,description,startAt,items,options={})=>({label,description,startAt,items,...options});
 const result=clientJourneyNavigation(input,item,section);
 assert.deepEqual(input,copy);assert(result.find(g=>g.label==='More tools').items.some(e=>e.to==='/future-tool'));
});
