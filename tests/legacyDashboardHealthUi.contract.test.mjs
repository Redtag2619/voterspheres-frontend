import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {
  dashboardCount, dashboardEmptyText, dashboardErrorMessage, dashboardPresentation,
  emptyDashboardData, normalizeDashboardResponse, readDashboard, DASHBOARD_TIMEOUT_MS
} from '../src/lib/dashboardReadState.mjs';

const source=readFileSync(new URL('../src/pages/Dashboard.jsx',import.meta.url),'utf8');
const start='  const loadDashboard = useCallback(async () => {';
const end='  const allRecords = useMemo(';
function loader(api){
  const begin=source.indexOf(start),finish=source.indexOf(end,begin);
  assert.ok(begin>=0&&finish>begin,'dashboard lifecycle anchors must exist');
  assert.equal(source.indexOf(start,begin+1),-1,'loader is unique');
  const model={loading:false,error:null,data:null,activeRequest:{current:null}};
  let effect;
  // Execute the actual page's non-JSX lifecycle in an isolated test context.
  // Mock hooks, model setters and API; use the production response helper.
  const {loadDashboard}=vm.runInNewContext(source.slice(begin,finish)+'\n({loadDashboard})',{
    AbortController,api,readDashboard,emptyDashboardData,dashboardErrorMessage,
    activeRequest:model.activeRequest,useCallback:fn=>fn,useEffect:fn=>{effect=fn},
    setLoading:value=>{model.loading=value},setError:value=>{model.error=value},setDashboardData:value=>{model.data=value}
  });
  return {loadDashboard,model,mount:()=>effect()};
}
const good=extra=>({metrics:[{label:'Receipts',value:0}],feed:[{title:'Example'}],battlegrounds:[],leaderboard:[],vendors:[],fundraisingSummary:null,data_status:'ready',source_status:[{source:'feed',status:'ok'}],...extra});

test('failed reads display unavailable state rather than healthy zero fallback (actual dashboard loader)',async()=>{
  const instance=loader({get:async()=>{throw Object.assign(Error('private provider detail'),{code:'ECONNABORTED'});}});
  await instance.loadDashboard();
  assert.equal(instance.model.loading,false);
  assert.equal(instance.model.data.data_status,'unavailable');
  assert.deepEqual(instance.model.data.metrics,[]);
  assert.deepEqual(instance.model.data.feed,[]);
  assert.match(instance.model.error,/did not load in time/);
  assert.doesNotMatch(instance.model.error,/private provider detail/);
  const view=dashboardPresentation(instance.model.loading,instance.model.data.data_status);
  assert.equal(view.label,'Unavailable');assert.equal(view.scoreAllowed,false);
  assert.equal(dashboardCount(view,0),'—');
  assert.match(source,/role="alert"[^\n]+Retry dashboard/);
  assert.match(source,/view.status !== "ready" \|\| !dashboardData.metrics.length/);
});

test('readiness remains conditional on explicit source health and degraded detail is labeled',()=>{
  const degraded=normalizeDashboardResponse(good({data_status:'ready',source_status:[{source:'feed',status:'error'}]}));
  assert.equal(degraded.data_status,'degraded');assert.equal(degraded.feed.length,1);
  const view=dashboardPresentation(false,degraded.data_status);
  assert.equal(view.scoreAllowed,false);assert.equal(view.complete,false);
  assert.equal(view.label,'Partial data');
  assert.match(dashboardEmptyText(view,'No records'),/incomplete or unverified/);
  assert.match(source,/view.scoreAllowed && [^\n]+Modeled readiness/);
  assert.match(source,/no aggregate readiness or zero-record conclusion is reported/);
  assert.match(source,/unavailable or incomplete/);
  const healthy=normalizeDashboardResponse(good());
  assert.equal(dashboardPresentation(false,healthy.data_status).scoreAllowed,true);
  assert.equal(healthy.metrics[0].value,0);
});

test('old backend health remains unknown and the revised HTTP timeout is bounded, explicit and dashboard-local',async()=>{
  let called=0;const instance=loader({get:async(path,config)=>{
    called++;assert.equal(path,'/intelligence/dashboard');
    assert.equal(config.timeout,20_000);assert.equal(config.timeout,DASHBOARD_TIMEOUT_MS);
    assert.ok(config.signal instanceof AbortSignal);
    return {data:good({data_status:undefined})};
  }});
  await instance.loadDashboard();
  assert.equal(called,1);assert.equal(instance.model.data.data_status,'unknown');
  const view=dashboardPresentation(false,instance.model.data.data_status);
  assert.equal(view.scoreAllowed,false);assert.equal(view.complete,false);assert.equal(view.label,'Source health unknown');
  assert.doesNotMatch(source,/\{loading \? "Loading" : "Ready"\}/);
});

test('dashboard refresh recovers after a genuine failed read without retaining old error or inventing amounts',async()=>{
  let calls=0;const instance=loader({get:async()=>{if(++calls===1)throw Error('unavailable');return {data:good()};}});
  await instance.loadDashboard();assert.equal(instance.model.data.data_status,'unavailable');assert.notEqual(instance.model.error,'');
  await instance.loadDashboard();assert.equal(instance.model.data.data_status,'ready');assert.equal(instance.model.error,'');
  assert.equal(instance.model.data.metrics[0].value,0);assert.equal(instance.model.loading,false);assert.equal(calls,2);
});

test('duplicate refresh cannot start another request while previous load is pending',async()=>{
  let resolve,calls=0;
  const instance=loader({get:()=>{calls++;return new Promise(r=>{resolve=r;});}});
  const pending=instance.loadDashboard();assert.equal(instance.model.loading,true);
  await instance.loadDashboard();assert.equal(calls,1);
  resolve({data:good()});await pending;assert.equal(instance.model.loading,false);
  assert.equal(instance.model.data.data_status,'ready');
});

test('cleanup aborts in-flight load and prevents late stale data from replacing the new response',async()=>{
  let firstResolve,secondResolve,firstSignal,calls=0;
  const instance=loader({get:(_path,config)=>{
    if(++calls===1){firstSignal=config.signal;return new Promise(r=>{firstResolve=r;});}
    return new Promise(r=>{secondResolve=r;});
  }});
  const cleanup=instance.mount();assert.equal(calls,1);cleanup();assert.equal(firstSignal.aborted,true);
  const fresh=instance.loadDashboard();assert.equal(calls,2);
  secondResolve({data:good({metrics:[{label:'New',value:42}]})});await fresh;
  firstResolve({data:good({metrics:[{label:'Stale',value:999}]})});
  // The effect-started promise is not returned by React; flush all microtasks.
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(instance.model.data.metrics[0].label,'New');
  assert.equal(instance.model.data.metrics[0].value,42);
  assert.equal(instance.model.loading,false);
});
