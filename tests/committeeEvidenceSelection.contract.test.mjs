import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/pages/DarkMoneyExposure.jsx',import.meta.url),'utf8');
function harness(){
 const pending=[],state={};
 const context=vm.createContext({profileVersion:{current:0},requestVersion:{current:0},cycle:2026,
 api:{darkMoneyExposureProfile:(id,params)=>new Promise((resolve,reject)=>pending.push({id,params,resolve,reject}))},
 unwrapPayload:x=>x,setSelected:x=>state.selected=x,setProfile:x=>state.profile=x,setProfileLoading:x=>state.loading=x,setProfileError:x=>state.error=x,setEvidenceVisit:()=>{}});
 const start=source.indexOf('  const openProfile = useCallback(async (committee) => {');
 const end=source.indexOf('  }, [cycle]);',start);
 vm.runInContext(source.slice(start,end).replace('const openProfile = useCallback(async','globalThis.openProfile = async')+'  };',context);
 const close=source.slice(source.indexOf('  function closeProfile()'),start);
 vm.runInContext(close,context);
 return {context,state,pending};
}
test('actual handler requests selected ID and cycle and exposes loading',async()=>{
 const {context,state,pending}=harness();const p=context.openProfile({committee_id:' C00547349 '});
 assert.equal(state.loading,true);assert.equal(pending[0].id,'C00547349');assert.equal(pending[0].params.cycle,2026);
 pending[0].resolve({relationships:[{id:1}]});await p;assert.equal(state.profile.relationships.length,1);assert.equal(state.loading,false);
});
test('slower prior selection cannot replace current evidence',async()=>{
 const {context,state,pending}=harness();const a=context.openProfile({committee_id:'A'}),b=context.openProfile({committee_id:'B'});
 pending[1].resolve({id:'B'});await b;pending[0].resolve({id:'A'});await a;
 assert.equal(state.profile.id,'B');assert.equal(state.selected.committee_id,'B');
});
test('close and dashboard changes invalidate pending responses',async()=>{
 for(const mode of ['close','scope']){const {context,state,pending}=harness();const p=context.openProfile({committee_id:'A'});
 if(mode==='close')context.closeProfile();else context.requestVersion.current++;
 pending[0].resolve({id:'A'});await p;assert.equal(state.profile,null);
 if(mode==='close'){assert.equal(state.loading,false);assert.equal(state.selected,null);}}
});
test('missing ID and provider errors are visible',async()=>{
 const {context,state,pending}=harness();await context.openProfile({});assert.match(state.error,/no committee ID/);assert.equal(pending.length,0);
 const p=context.openProfile({committee_id:'A'});pending[0].reject(new Error('Unavailable'));await p;
 assert.equal(state.error,'Unavailable');assert.equal(state.loading,false);
});
test('selected evidence precedes board and receives focus and scroll',()=>{
 assert.ok(source.indexOf('id="committee-evidence"')<source.indexOf('title="Committee Exposure Board"'));
 assert.match(source,/evidenceRef.current\?\.focus/);assert.match(source,/evidenceRef.current\?\.scrollIntoView/);
 assert.match(source,/role="status">Loading committee evidence/);
});
