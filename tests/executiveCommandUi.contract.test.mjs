import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=rel=>fs.readFileSync(new URL(rel,import.meta.url),'utf8');
function apiHarness(data){let calls=0;const c=vm.createContext({api:{get:async()=>{calls++;return {data};}}});vm.runInContext(read('../src/api/executiveAiCommandApi.js').replace(/^import .*;\n/,'').replace(/export /g,''),c);return {c,calls:()=>calls};}
test('API preserves empty live response without sample substitutions',async()=>{const h=apiHarness({ok:true,workspace_id:12,missions:[],timeline:[],brief:null,summary:{activeExecutiveMissions:0}});const r=await h.c.fetchExecutiveAiCommand(12);assert.equal(r.missions.length,0);assert.equal(r.timeline.length,0);assert.equal(r.brief,null);assert.equal(r.summary.activeExecutiveMissions,0);});
test('API rejects missing workspace, wrong workspace and failed response',async()=>{
 const h=apiHarness({ok:true,workspace_id:1,missions:[],timeline:[]});await assert.rejects(h.c.fetchExecutiveAiCommand(),/workspace/i);assert.equal(h.calls(),0);await assert.rejects(h.c.fetchExecutiveAiCommand(12),/does not match/);
 const b=apiHarness({ok:false,error:'Unavailable'});await assert.rejects(b.c.fetchExecutiveAiCommand(12),/Unavailable/);
});
test('section navigation reveals first then focuses and scrolls, and missing target is safe',()=>{
 const events=[],target={setAttribute(){},focus(){events.push('focus');},scrollIntoView(){events.push('scroll');}};
 const c=vm.createContext({document:{getElementById:id=>id==='found'?target:null},CustomEvent:function(type,opts){this.type=type;this.detail=opts.detail;},window:{dispatchEvent:e=>events.push(e.detail.id),requestAnimationFrame:fn=>fn()}});
 vm.runInContext(read('../src/lib/executiveSectionNavigation.js').replace('export ',''),c);assert.equal(c.jumpToExecutiveSection('missing'),false);assert.equal(c.jumpToExecutiveSection('found'),true);assert.deepEqual(events,['found','focus','scroll']);
});
test('mission consultation and voice use selected mission and active workspace',()=>{
 const source=read('../src/pages/ExecutiveAICommandPlatform.jsx');const body=source.slice(source.indexOf('async function submitQuestion'),source.indexOf('  const voice ='));
 assert.match(source,/missions.find\(item => String\(item.id\) === String\(executiveContext\?\.mission_id\)\)/);
 assert.doesNotMatch(body,/const activeMission = missions\[0\]/);
 assert.match(source,/workspace_id: executiveContext\?\.workspace_id/);assert.match(source,/workspaceId: executiveContext\?\.workspace_id/);
 assert.doesNotMatch(source,/fetchExecutiveAiCommand\(1\)/);assert.match(source,/version !== loadVersion.current/);assert.match(source,/String\(data.workspace_id\) === String\(workspaceId\)/);
});
test('every declared section target exists and unsupported actions are explicit',()=>{
 const source=read('../src/pages/ExecutiveAICommandPlatform.jsx');for(const [,id] of source.matchAll(/\{ id: "(cmd-[^"]+)"/g))assert.ok(source.includes(`id="${id}"`),id);
 for(const label of ['Approve','Delegate','Request Analysis'])assert.ok(source.includes(`${label} — unavailable`));
 const collapse=read('../src/components/ui/CollapsibleSection.jsx');assert.match(collapse,/voterspheres:reveal-section/);assert.match(collapse,/onOpenChange\(true\)/);
});
import {buildCommandStateMetrics} from '../src/lib/executiveCommandMetrics.js';
test('map uses reported mission metrics, preserves zero, leaves unknown states empty and is order independent',()=>{
 const meta={a:{abbr:'GA'},b:{abbr:'PA'}};const rows=[{state:'GA',risk_percentage:80,confidence_percentage:0},{state:'GA',risk_percentage:20,impact_percentage:25}];
 const a=buildCommandStateMetrics(meta,rows,[],x=>x),b=buildCommandStateMetrics(meta,[...rows].reverse(),[],x=>x);
 assert.equal(a.GA.risk_percentage,80);assert.equal(a.GA.status,'critical');assert.equal(a.GA.readiness_percentage,20);assert.equal(a.GA.confidence_percentage,0);assert.equal(a.PA.risk_percentage,null);assert.equal(a.PA.source,'unavailable');assert.deepEqual(a,b);
});
test('actual refresh handler keeps newer response when an older request finishes last',async()=>{
 const source=read('../src/pages/ExecutiveAICommandPlatform.jsx');const start=source.indexOf('  const loadData = useCallback(async () => {');const end=source.indexOf('  }, [workspaceId]);',start);
 const pending=[],state={};const c=vm.createContext({workspaceId:'12',loadVersion:{current:0},fetchExecutiveAiCommand:()=>new Promise(resolve=>pending.push(resolve)),arr:x=>Array.isArray(x)?x:[],setData:x=>state.data=x,setLoading:x=>state.loading=x,setLoadError:x=>state.error=x,setActiveMissionId:()=>{},setLastUpdated:()=>{},Date});
 vm.runInContext(source.slice(start,end).replace('const loadData = useCallback(async () => {','globalThis.loadData = async () => {')+'};',c);
 const a=c.loadData(),b=c.loadData();pending[1]({workspace_id:12,missions:[],id:'new'});await b;pending[0]({workspace_id:12,missions:[],id:'old'});await a;assert.equal(state.data.id,'new');assert.equal(state.loading,false);
});
