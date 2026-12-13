import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {vendorOpportunityReference,savedVendorTask,vendorTaskHref,payeeKey,revealVendorGraph} from '../src/lib/vendorCardActions.js';
import {opportunityCreateUrl} from '../src/lib/opportunityWorkflow.js';
const source=file=>fs.readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
test('stored vendor IDs and reported payee name/cycle references remain separate; modeled boxes explain ineligibility',()=>{
  assert.deepEqual(vendorOpportunityReference({opportunity_record_id:7,source:'fec_schedule_b'},2026),{kind:'vendor',key:'7'});
  const ref=vendorOpportunityReference({id:'fec-vendor-0-X',source:'fec_schedule_b',vendor_name:'X & Y'},2024);
  assert.deepEqual(ref,{kind:'vendor_payee',key:'[2024,"X & Y"]'});assert(opportunityCreateUrl(ref.kind,ref.key).includes('kind=vendor_payee'));
  assert.equal(vendorOpportunityReference({id:7,source:'modeled_baseline'},2026),null);assert.equal(payeeKey(2025,'X'),null);assert.equal(payeeKey('', 'X'),null);
});
test('task navigation requires a confirmed saved ID and supports both workspace and firmwide task links',()=>{
  for(const result of [undefined,{}, {ok:false,task:{id:7}},{task:{id:'bad'}}])assert.throws(()=>savedVendorTask(result));
  const task=savedVendorTask({ok:true,duplicate:true,task:{id:7,workspace_id:2}});assert.equal(vendorTaskHref(task),'/command-center?source=vendor-network-task&task_id=7&workspace_id=2#command-execution-section');
  assert.equal(vendorTaskHref({id:8}),'/command-center?source=vendor-network-task&task_id=8#command-execution-section');
});
test('graph focus and scroll respect reduced motion',()=>{
  const calls=[];globalThis.window={matchMedia:()=>({matches:true})};revealVendorGraph({focus:o=>calls.push(['focus',o]),scrollIntoView:o=>calls.push(['scroll',o])});assert.deepEqual(calls,[['focus',{preventScroll:true}],['scroll',{block:'start',behavior:'auto'}]]);delete globalThis.window;
});
function taskLoader(options={}){
  const s=source('pages/CommandCenter.jsx'),start=s.indexOf('  async function loadTasks() {'),end=s.indexOf('\n  async function refreshAll()',start);
  const saved={tasks:null,message:'',params:null},scope='vendor::7';
  const deps={campaignOverviewMode:true,vendorTaskMode:true,overviewWorkspaceId:'',overviewTaskId:'7',overviewInvalid:false,overviewScopeKey:scope,overviewRequest:{current:0},currentOverviewScope:{current:scope},setTasksLoading:()=>{},setTaskSyncMessage:m=>saved.message=m,setTasks:t=>saved.tasks=t,setLoadedOverviewScope:()=>{},normalizeList:v=>v.results,getTaskId:t=>t.id,api:{get:async(_,config)=>{saved.params=config;return {data:{results:[{id:7,workspace_id:null},{id:8,workspace_id:2}]}};}},...options};
  const fn=new Function('deps',`const {${Object.keys(deps).join(',')}}=deps;${s.slice(start,end)};return loadTasks;`)(deps);
  return {saved,fn};
}
test('Command Center exact firmwide task loader bypasses ambient workspace injection and excludes other tasks',async()=>{
  const {saved,fn}=taskLoader();await fn();assert.deepEqual(saved.tasks,[{id:7,workspace_id:null}]);assert.deepEqual(saved.params.params,{limit:250,task_id:'7'});assert.equal(saved.params.skipWorkspaceInjection,true);
});
test('workspace task loader keeps task/workspace match; invalid and stale requests reveal no other task',async()=>{
  const {saved,fn}=taskLoader({overviewWorkspaceId:'2',overviewTaskId:'8'});await fn();assert.deepEqual(saved.tasks,[{id:8,workspace_id:2}]);
  const invalid=taskLoader({overviewInvalid:true});await invalid.fn();assert.deepEqual(invalid.saved.tasks,[]);assert.match(invalid.saved.message,/Invalid vendor task/);assert.equal(invalid.saved.params,null);
  const stale=taskLoader({currentOverviewScope:{current:'other'}});await stale.fn();assert.deepEqual(stale.saved.tasks,[]);
});
test('selected task stays hidden for invalid, unloaded, failed or mismatched explicit task scopes',()=>{
  const expression=source('pages/CommandCenter.jsx').match(/const selectedTask = ([^;]+);/)[1];
  const values={campaignOverviewMode:true,overviewInvalid:false,loadedOverviewScope:'vendor::7',overviewScopeKey:'vendor::7',tasks:[{id:7}],getTaskId:t=>t.id,storedTask:{id:7},overviewWorkspaceId:'',overviewTaskId:'7'};
  const evaluate=patch=>{const deps={...values,...patch};return new Function('deps',`const {${Object.keys(deps).join(',')}}=deps;return ${expression};`)(deps);};
  assert.equal(evaluate({}).id,7);for(const patch of [{overviewInvalid:true},{loadedOverviewScope:'old'},{tasks:[]},{storedTask:{id:8}}])assert.equal(evaluate(patch),null);
});

test("null vendor loading state remains safe",()=>{
  for(const value of [null,undefined,{},[],0,"vendor"])
    assert.equal(vendorOpportunityReference(value,2026),null);
  assert.deepEqual(
    vendorOpportunityReference({opportunity_record_id:9},2026),
    {kind:"vendor",key:"9"}
  );
  assert.deepEqual(
    vendorOpportunityReference({source:"fec_schedule_b",vendor_name:"Payee"},2026),
    {kind:"vendor_payee",key:'[2026,"Payee"]'}
  );
});
