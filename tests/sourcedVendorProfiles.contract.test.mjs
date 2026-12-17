import test from 'node:test';
import assert from 'node:assert/strict';
import {loadSourcedVendorProfiles} from '../src/lib/sourcedVendorProfiles.js';
const profile=(id,name='Deliver Strategies')=>({id,name,source:'sourced_company_directory',email:'info@deliverstrategies.com'});
test('company contacts beyond the first directory page load with no map or status filters',async()=>{
 const calls=[];
 const result=await loadSourcedVendorProfiles(async(params)=>{calls.push(params);return params.page===1?{results:Array.from({length:100},(_,i)=>({id:i+100,source:'fec'})),total:101}:{results:[profile(4)],total:101};});
 assert.equal(calls.length,2);assert.equal(calls[0].state,'');assert.equal(calls[0].status,'');assert.equal(calls[0].category,'');assert.equal(calls[0].q,'');assert.equal(calls[0].cycle,undefined);
 assert.equal(result.profiles.length,1);assert.equal(result.profiles[0].opportunity_record_id,4);assert.equal(result.profiles[0].email,'info@deliverstrategies.com');assert.equal(result.incomplete,false);
});
test('same-name FEC records stay outside contact profiles and repeated IDs are deduplicated',async()=>{
 const result=await loadSourcedVendorProfiles(async()=>({results:[profile(4),profile(4),{id:88,name:'Deliver Strategies',source:'fec',contract_value:500}],total:3}));
 assert.equal(result.profiles.length,1);assert.equal(result.profiles[0].contract_value,undefined);
});
test('API errors and malformed responses remain failures, not empty success',async()=>{
 await assert.rejects(loadSourcedVendorProfiles(async()=>{throw Error('HTTP 403');}),/403/);
 await assert.rejects(loadSourcedVendorProfiles(async()=>({error:'unexpected'})),/unsupported/);
 await assert.rejects(loadSourcedVendorProfiles(async()=>({results:[profile(null)]})),/identity/);
});
test('confirmed empty directory stays empty and cancellation rejects stale results',async()=>{
 assert.deepEqual(await loadSourcedVendorProfiles(async()=>({results:[],total:0})),{profiles:[],incomplete:false});
 const c=new AbortController();c.abort();await assert.rejects(loadSourcedVendorProfiles(async()=>({results:[profile(4)]}),c.signal),/cancelled/);
});
test('directory reads are bounded and disclose partial coverage',async()=>{
 let calls=0;const result=await loadSourcedVendorProfiles(async()=>{calls++;return {results:Array.from({length:100},(_,i)=>({id:i+1,source:'fec'})),total:20000};});
 assert.equal(calls,100);assert.equal(result.incomplete,true);
});
