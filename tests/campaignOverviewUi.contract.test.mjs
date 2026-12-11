import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {campaignId,campaignLink,campaignOverviewResponse,campaignChanges,safeEvidenceUrl,assertCampaignReport,latestCampaignRequest} from '../src/lib/campaignOverview.js';
const page=fs.readFileSync(new URL('../src/pages/CampaignOverview.jsx',import.meta.url),'utf8');
const reports=fs.readFileSync(new URL('../src/pages/IntelligenceReports.jsx',import.meta.url),'utf8');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
test('older campaign response and failure never overwrite the latest selection',async()=>{
 const gate=latestCampaignRequest(),a=deferred(),b=deferred(),published=[],errors=[];
 const first=gate.run(()=>a.promise,v=>published.push(v),e=>errors.push(e));const second=gate.run(()=>b.promise,v=>published.push(v),e=>errors.push(e));b.resolve('B');await second;a.resolve('A');await first;assert.deepEqual(published,['B']);
 const old=deferred();const pending=gate.run(()=>old.promise,v=>published.push(v),e=>errors.push(e));gate.invalidate();old.reject(Error('late'));await pending;assert.equal(errors.length,0);
});
test('scope validation rejects foreign responses and exact report links open only requested campaign',()=>{
 const collections=Object.fromEntries(['tasks','signals','activity','reports'].map(k=>[k,{status:'available'}]));
 assert.throws(()=>campaignOverviewResponse({ok:true,workspace:{id:8},collections},7));assert.equal(campaignOverviewResponse({ok:true,workspace:{id:7},collections},7).workspace.id,7);
 assert.throws(()=>assertCampaignReport({id:21,workspace_id:null},21,'7'));assert.throws(()=>assertCampaignReport({id:21,workspace_id:8},21,'7'));assert.equal(assertCampaignReport({id:21,workspace_id:7},21,'7').id,21);
 assert.equal(campaignLink('/intelligence-reports','7',{report_id:'21'}),'/intelligence-reports?workspace_id=7&report_id=21');
});
test('invalid IDs and unsafe evidence links cannot become executable links',()=>{
 assert.equal(campaignId('7x'),'');assert.equal(campaignId('9007199254740992'),'');assert.equal(safeEvidenceUrl('javascript:alert(1)'),null);assert.equal(safeEvidenceUrl('https://u:p@example.com'),null);assert.equal(safeEvidenceUrl('https://fec.gov/data/'),'https://fec.gov/data/');assert.doesNotMatch(page,/dangerouslySetInnerHTML/);
});
test('date windows do not invent changes for undated, future or old records',()=>{
 const rows=[{date:'2026-12-10T12:00:00Z'},{date:'2026-01-01'},{date:null},{date:'2027-01-01'}],now=Date.parse('2026-12-11T12:00:00Z');assert.equal(campaignChanges(rows,'7',now).length,1);assert.equal(campaignChanges(rows,'all',now).length,2);
});
test('overview is connected to current workspace and task/source/report detail routes',()=>{
 assert.match(page,/useWorkspace/);assert.match(page,/gate.current.invalidate/);assert.match(page,/state.id===id/);assert.match(page,/workspaceError/);assert.match(page,/campaign-overview.*params:\{workspace_id:id\}/);assert.match(page,/<details className="co-item" id=\{`task-/);assert.match(page,/Open this report/);assert.match(page,/prefers-reduced-motion/);assert.match(page,/grid-template-columns:1fr/);assert.match(page,/not a before\/after change log/);
 const app=fs.readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');assert.match(app,/path="\/campaign-workspace\/overview" element=\{<CampaignOverview/);
});
test('report page honors exact report and workspace parameters and posts explicit workspace scope',()=>{
 assert.match(reports,/overviewParams.get\("report_id"\)/);assert.match(reports,/if\(requestedReportId\)openReport\(requestedReportId\)/);assert.match(reports,/workspace_id:scopedWorkspaceId\?Number\(scopedWorkspaceId\):null/);assert.match(reports,/String\(r.workspace_id\?\?""\)===scope/);assert.match(reports,/assertCampaignReport\(result\?\.report,id,reportScopeRef.current\)/);
});
test('navigation exposes overview under the same entitlement as campaign operations',()=>{
 const nav=fs.readFileSync(new URL('../src/config/navigation.js',import.meta.url),'utf8'),rules=fs.readFileSync(new URL('../src/lib/entitlements.js',import.meta.url),'utf8');assert.match(nav,/item\("Campaign Overview", "\/campaign-workspace\/overview"/);assert.match(rules,/prefix: "\/campaign-workspace\/overview", minimumPlan: "pro", entitlement: "campaign_operations"/);
});
test('Command Center supports exact task/campaign links without changing ordinary board scope',()=>{
 const text=fs.readFileSync(new URL('../src/pages/CommandCenter.jsx',import.meta.url),'utf8');assert.match(text,/searchParams.get\("source"\) === "campaign-overview"/);assert.match(text,/workspace_id:overviewWorkspaceId/);assert.match(text,/task_id:overviewTaskId/);assert.match(text,/currentOverviewScope.current!==key/);assert.match(text,/loadedOverviewScope===overviewScopeKey/);assert.match(text,/Back to Campaign Overview/);
});
test('actual report controller loads scoped lists, rejects a foreign report and submits explicit campaign generation',async()=>{
 const state={selected:null,rows:[],error:''},calls=[];const scope='7';
 const api={async get(path,config){calls.push({path,config});return {data:{reports:[{id:21,workspace_id:7},{id:22,workspace_id:8},{id:23,workspace_id:null}]}};},async intelligenceReport(id){return {report:{id,workspace_id:id===22?8:7}};},async generateIntelligenceReport(payload){calls.push({payload});return {report:{id:24,workspace_id:7}};}};
 const start=reports.indexOf('  const selectedRef = useRef'),end=reports.indexOf('  async function copyReport()',start);
 const controller=new Function('api','useRef','useCallback','useEffect','setSelectedReport','setLoading','setReports','setLastUpdated','setError','setGenerating','setMessage','arr','generatedReportFromResponse','assertCampaignReport','reportScopeRef','scopedWorkspaceId','requestedReportId','invalidOverviewScope','invalidReportScopeRef',reports.slice(start,end)+';return {load,openReport,handleGenerate};')(
 api,v=>({current:v}),f=>f,()=>{},v=>state.selected=v,()=>{},v=>state.rows=v,()=>{},v=>state.error=v,()=>{},()=>{},v=>v.reports||[],r=>r.report,assertCampaignReport,{current:scope},scope,'',false,{current:false});
 await controller.load();assert.equal(calls[0].config.params.workspace_id,'7');assert.deepEqual(state.rows.map(r=>r.id),[21]);
 await controller.openReport(22);assert.equal(state.selected,null);assert.match(state.error,/does not match/);
 await controller.openReport(21);assert.equal(state.selected.id,21);
 await controller.handleGenerate({report_type:'daily_brief'});assert.equal(calls.find(c=>c.payload).payload.workspace_id,7);assert.equal(state.selected.id,24);
});
