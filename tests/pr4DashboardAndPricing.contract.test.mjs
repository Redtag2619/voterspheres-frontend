import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DASHBOARD_TIMEOUT_MS, normalizeDashboardResponse, emptyDashboardData, dashboardPresentation,
  dashboardCount, dashboardEmptyText, dashboardMoney, dashboardErrorMessage, readDashboard
} from '../src/lib/dashboardReadState.mjs';
const good=(extra={})=>({metrics:[{label:'Receipts',value:0}],feed:[{severity:'low',title:'Sample'}],battlegrounds:[],leaderboard:[],vendors:[],fundraisingSummary:null,data_status:'ready',source_status:[{source:'feed',status:'ok'}],...extra});
test('healthy response retains actual zero values, rows and source data',()=>{
  const input=good(),result=normalizeDashboardResponse(input);
  assert.equal(result.data_status,'ready');assert.deepEqual(result.metrics,input.metrics);assert.deepEqual(result.feed,input.feed);
  assert.equal(dashboardCount(dashboardPresentation(false,'ready'),0),'0');
  assert.equal(dashboardPresentation(false,'ready').scoreAllowed,true);
});
test('loading overrides previously ready state without presenting zeros',()=>{
  const view=dashboardPresentation(true,'ready');assert.equal(view.label,'Loading');assert.equal(view.scoreAllowed,false);assert.equal(dashboardCount(view,0),'—');
});
test('explicit genuine empty remains distinct from failure and no readiness percentage',()=>{
  const result=normalizeDashboardResponse(good({data_status:'empty',metrics:[],feed:[]}));
  assert.equal(result.data_status,'empty');assert.equal(dashboardPresentation(false,result.data_status).scoreAllowed,false);
  assert.equal(dashboardEmptyText(dashboardPresentation(false,'empty'),'filtered empty'),'No source records were reported.');
});
test('null or nonobject response and explicit failure cannot present zero totals',()=>{
  for(const input of [null,[],false,{ok:false},good({success:false})]){
    const result=normalizeDashboardResponse(input);assert.equal(result.data_status,'unavailable');assert.equal(result.metrics.length,0);
    assert.equal(dashboardCount(dashboardPresentation(false,result.data_status),0),'—');
  }
});
test('unknown old response preserves detail but not readiness/zero claims',()=>{
  const result=normalizeDashboardResponse(good({data_status:undefined}));assert.equal(result.data_status,'unknown');assert.equal(result.feed.length,1);
  assert.equal(dashboardPresentation(false,result.data_status).scoreAllowed,false);
});
test('degraded response preserves valid detail, suppresses aggregate count and score',()=>{
  const result=normalizeDashboardResponse(good({data_status:'degraded',vendors:[{vendor_name:'Sample'}]}));assert.equal(result.vendors.length,1);
  const view=dashboardPresentation(false,result.data_status);assert.equal(view.label,'Partial data');assert.equal(dashboardCount(view,0),'—');assert.equal(view.scoreAllowed,false);
  assert.match(dashboardEmptyText(view,'no items'),/incomplete or unverified/);
});
test('ready response with failed or malformed source evidence cannot certify readiness',()=>{
  for(const source_status of [[{status:'error'}],[{status:'unknown'}],[{}],[null],{}]){
    assert.equal(normalizeDashboardResponse(good({source_status})).data_status,'degraded');
  }
});
test('missing arrays and invalid records downgrade an otherwise ready response',()=>{
  for(const extra of [{metrics:null},{feed:null},{vendors:[undefined]},{leaderboard:[false]},{metrics:[{label:'bad'}]}]){
    assert.equal(normalizeDashboardResponse(good(extra)).data_status,'degraded');
  }
});
test('contradictory empty with returned rows is partial instead of authoritative empty',()=>{
  assert.equal(normalizeDashboardResponse(good({data_status:'empty'})).data_status,'degraded');
});
test('unavailable explicit status with stale payload withholds records',()=>{
  const result=normalizeDashboardResponse(good({data_status:'unavailable'}));assert.deepEqual(result.feed,[]);assert.deepEqual(result.metrics,[]);
});
test('money distinguishes missing data from actual reported zero',()=>{
  for(const value of [null,undefined,'',' ',false,'bad',NaN,Infinity])assert.equal(dashboardMoney(value),'Not reported');
  assert.equal(dashboardMoney(0),'$0');assert.equal(dashboardMoney('0'),'$0');
});
test('timeout, authorization and unknown failures use safe retry messages',()=>{
  assert.match(dashboardErrorMessage({code:'ECONNABORTED',message:'SECRET'}),/did not load in time/);
  assert.match(dashboardErrorMessage({response:{status:504}}),/did not load in time/);
  assert.match(dashboardErrorMessage({response:{status:401}}),/Sign in again/);
  assert.match(dashboardErrorMessage({response:{status:403}}),/access is not available/);
  assert.doesNotMatch(dashboardErrorMessage({message:'SECRET'}),/SECRET/);
});
test('one explicit scoped GET, 20-second timeout, cancellation passed to API',async()=>{
  const signal=new AbortController().signal;let calls=0;
  const result=await readDashboard({get:async(path,options)=>{calls++;assert.equal(path,'/intelligence/dashboard');assert.equal(options.timeout,DASHBOARD_TIMEOUT_MS);assert.equal(options.signal,signal);return {data:good()};}},signal);
  assert.equal(result.data_status,'ready');assert.equal(calls,1);assert.equal(DASHBOARD_TIMEOUT_MS,20_000);
});
test('transport failures bubble without hidden retries',async()=>{
  let calls=0;const error=Object.assign(new Error('timeout'),{code:'ECONNABORTED'});
  await assert.rejects(readDashboard({get:async()=>{calls++;throw error;}},new AbortController().signal),{code:'ECONNABORTED'});
  assert.equal(calls,1);
});
test('empty initial model contains no invented metrics, money or records',()=>{
  const model=emptyDashboardData();assert.deepEqual(model.metrics,[]);assert.deepEqual(model.vendors,[]);assert.equal(model.fundraisingSummary,null);
});
const page = name=>fs.readFileSync(new URL('../src/pages/'+name,import.meta.url),'utf8');
test('dashboard wiring has guarded lifecycle, manual retry, safe statuses and no fabricated flagship',()=>{
  const source=page('Dashboard.jsx');
  assert.match(source,/readDashboard\(api, controller.signal\)/);
  assert.match(source,/if \(activeRequest.current\) return;/);
  assert.match(source,/controller\?\.abort\(\)/);
  assert.match(source,/activeRequest.current !== controller \|\| controller.signal.aborted/);
  assert.match(source,/setDashboardData\(emptyDashboardData\("unavailable"\)\)/);
  assert.match(source,/view.scoreAllowed && [^\n]+\? `\$\{readinessScore\}% Modeled readiness/);
  assert.match(source,/role="alert"[^\n]+Retry dashboard/);
  assert.match(source,/dashboardEmptyText\(view, "No vendors match/);
  assert.match(source,/view.status !== "ready" \|\| !dashboardData.metrics.length/);
  assert.doesNotMatch(source,/Waiting on live dashboard|"61\.8"|"\+3\.1 vs last cycle"|"Contained"|"Stable"|timeout: 8000/);
  assert.match(source,/to="\/vendors"/);assert.match(source,/to="\/command-center"/);
});
test('public demo link uses existing landing anchor and internal launch reminder is removed',()=>{
  const source=page('Pricing.jsx'),landing=page('LandingPage.jsx');
  assert.match(source,/<a href="\/#request-demo" className="vs-button vs-button-primary">Request a product demo<\/a>/);
  assert.match(landing,/id=["']request-demo["']/);
  assert.doesNotMatch(source,/Confirm your production security, privacy, retention, and compliance terms before public launch/);
  assert.match(source,/VoterSpheres requires sign-in to access workspace features/);
});
