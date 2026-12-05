import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=rel=>fs.readFileSync(new URL(rel,import.meta.url),'utf8');
const page=read('../src/pages/AutonomousCampaignOperations.jsx');
function harness(data){let calls=0;const c=vm.createContext({api:{get:async()=>{calls++;return {data};}}});vm.runInContext(read('../src/api/autonomousCampaignOperationsApi.js').replace(/^import .*;\n/,'').replace(/export /g,''),c);return {c,calls:()=>calls};}
test('empty plans, alerts and playbooks stay empty, never become samples',async()=>{
 const {c}=harness({ok:true,workspace_id:12,summary:{activeOperationPlans:0},plans:[],alerts:[],playbooks:[]});
 const result=await c.fetchAutonomousCampaignOperations(12);for(const key of ['plans','alerts','playbooks'])assert.equal(result[key].length,0);assert.equal(result.summary.activeOperationPlans,0);
});
test('missing workspace, mismatched response, failed response and malformed lists are rejected',async()=>{
 const h=harness({ok:true,workspace_id:1,plans:[],alerts:[],playbooks:[]});await assert.rejects(h.c.fetchAutonomousCampaignOperations(),/workspace/);assert.equal(h.calls(),0);await assert.rejects(h.c.fetchAutonomousCampaignOperations(12),/does not match/);
 const b=harness({ok:false,error:'Unavailable'});await assert.rejects(b.c.fetchAutonomousCampaignOperations(12),/Unavailable/);
 const d=harness({ok:true,workspace_id:12,plans:null,alerts:[],playbooks:[]});await assert.rejects(d.c.fetchAutonomousCampaignOperations(12),/Invalid/);
});
test('template operations cannot call the API and health is workspace scoped',async()=>{
 const h=harness({ok:true,workspace_id:12});await assert.rejects(h.c.seedAutonomousCampaignOperations(),/disabled/);await assert.rejects(h.c.generateAutonomousOperationPlan(),/disabled/);assert.equal(h.calls(),0);await h.c.getAutonomousCampaignOperationsHealth(12);assert.equal(h.calls(),1);
});
test('actual refresh handler rejects stale responses',async()=>{
 const start=page.indexOf('  const loadData = useCallback(async () => {'),end=page.indexOf('  }, [workspaceId]);',start);const pending=[],state={};
 const c=vm.createContext({workspaceId:'12',loadVersion:{current:0},fetchAutonomousCampaignOperations:()=>new Promise(resolve=>pending.push(resolve)),arr:x=>Array.isArray(x)?x:[],setData:x=>state.data=x,setLoading:x=>state.loading=x,setLoadError:x=>state.error=x,setActivePlanId:()=>{}});
 vm.runInContext(page.slice(start,end).replace('const loadData = useCallback(async () => {','globalThis.loadData = async () => {')+'};',c);
 const a=c.loadData(),b=c.loadData();pending[1]({plans:[],id:'new'});await b;pending[0]({plans:[],id:'old'});await a;assert.equal(state.data.id,'new');assert.equal(state.loading,false);
});
test('selection uses record ID and does not group or remove same-title records',()=>{
 assert.match(page,/plans.find\(\(item\) => String\(item.id\) === String\(activePlanId\)\)/);
 assert.match(page,/plans.map\(\(plan\)/);assert.match(page,/setActivePlanId\(plan.id\)/);
 assert.match(page,/Plan #\$\{plan.id\}/);assert.match(page,/planCreatedLabel\(plan.created_at\)/);
 assert.match(page,/Plan #\$\{activePlan.id\}/);assert.match(page,/arr\(activePlan.tasks\).map/);
 assert.match(page,/reviewRef.current\?\.scrollIntoView/);assert.match(page,/String\(data.workspace_id\) === String\(workspaceId\)/);
});
test('unreported percentages and creation dates are not fabricated',()=>{
 const pct=page.slice(page.indexOf('function pct('),page.indexOf('\n}',page.indexOf('function pct('))+2);
 const dates=page.slice(page.indexOf('function planCreatedLabel('),page.indexOf('function PlanRow('));
 const c=vm.createContext({Date});vm.runInContext(pct+'\n'+dates,c);assert.equal(c.pct(null),'Not reported');assert.equal(c.planCreatedLabel(null),'Not reported');assert.equal(c.planCreatedLabel('bad'),'Not reported');
});
