import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {readMapDonorPreview,donorPreviewError} from "../src/lib/electionMapDonorPreview.mjs";
const q={state:"LA",cycle:"2026",candidate_id:"H6LA00001"};
const row={state:"LA",candidate_id:q.candidate_id};
const valid={...q,cycle:2026,ok:true,schema:"sr1322-map-donor-preview-v1",match_scope:"candidate",returned:1,results:[row],limit:10,complete_inventory:false};
test("one request only, exact context, explicit 12s timeout and cancellation signal",async()=>{
 const calls=[],controller=new AbortController();
 const result=await readMapDonorPreview({get:async(...args)=>{calls.push(args);return{data:valid};}},q,controller.signal);
 assert.equal(result.match_scope,"candidate");
 assert.deepEqual(calls,[["/donors/network/map-preview",{params:q,timeout:12000,signal:controller.signal,skipWorkspaceInjection:true}]]);
});
test("scope mismatches, legacy, excess and unlabelled fallback responses rejected",async()=>{
 for(const data of [{...valid,cycle:2028},{...valid,state:"TX"},{...valid,candidate_id:"other"},{results:[]},{...valid,results:[{...row,candidate_id:null}]},{...valid,match_scope:"state"},{...valid,returned:0},{...valid,complete_inventory:true},{...valid,returned:11,results:Array(11).fill(row)}])
  await assert.rejects(readMapDonorPreview({get:async()=>({data})},q));
 for(const data of [{...valid,match_scope:"state",results:[{...row,candidate_id:null}]},{...valid,match_scope:"none",results:[],returned:0}])
  assert.equal((await readMapDonorPreview({get:async()=>({data})},q)).match_scope,data.match_scope);
});
test("timeout and failure stay explicit, no hidden legacy fallback",async()=>{
 let calls=0;
 await assert.rejects(readMapDonorPreview({get:async()=>{calls++;throw Error("failure");}},q));
 assert.equal(calls,1);
 assert.match(donorPreviewError({code:"ECONNABORTED"}),/Retry/);
 assert.match(donorPreviewError({response:{data:{code:"MAP_DONOR_READ_TIMEOUT"}}}),/Retry/);
});
test("page aborts stale requests, hides old selection, offers retry and labels statewide preview",()=>{
 const source=fs.readFileSync(new URL("../src/pages/ElectionMap.jsx",import.meta.url),"utf8");
 assert.match(source,/controller\.abort\(\)/);
 assert.match(source,/if \(!active\) return;/);
 assert.match(source,/donorLoadedKey === donorSelectionKey/);
 assert.match(source,/setDonorRetry\(n => n \+ 1\)/);
 assert.match(source,/statewide stored records, not donors to the selected candidate/);
 assert.doesNotMatch(source,/fallbackData|loadDonorIntel|live: 1/);
 assert.match(source,/donorRetry\]\);/);
});
