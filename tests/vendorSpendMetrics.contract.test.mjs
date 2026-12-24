import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {readSpendPayload,spendStatus,spendMoney,spendGroupMetric,observedStateIndex,stateEvidence} from "../src/lib/vendorSpendMetrics.js";

const row=(name="Vendor A",state="TX",amount=123)=>({vendor_name:name,state,source:"fec_schedule_b",contract_value:amount});
function response(){
  return {cycle:2026,_live_fec:true,data_status:"available",
    summary:{total_vendors:1093,active_vendors:100,states_covered:48,categories_covered:7,total_spend:1941805126.45,returned_vendor_count:2,total_spend_scope:"matching_visible_imported_records",national_completeness_certified:false},
    results:[row(),row("Vendor B","CA",10)],states:[{state:"TX",vendor_count:98,transaction_count:332,total_amount:123456789},{state:"CA",vendor_count:42,transaction_count:55,total_amount:98765}],
    categories:[{category:"Direct Mail",vendor_count:97,transaction_count:201,total_amount:59724732.28}]};
}
test("validated full summary is not the returned row subtotal",()=>{
 const result=readSpendPayload(response(),"2026");
 assert.equal(result.summary.total_vendors,1093);assert.equal(result.summary.total_spend,1941805126.45);
 assert.deepEqual(spendGroupMetric(result.results,true),{count:2,spend:133});
 assert.equal(spendMoney(result.summary.total_spend),"$1,941,805,126.45");
});
test("accepts axios response envelope, rejects mismatched cycle",()=>{
 assert.equal(readSpendPayload({data:response()},2026).cycle,2026);
 assert.throws(()=>readSpendPayload(response(),2028),/invalid/);
});
test("rejects legacy payload or error masquerading as empty",()=>{
 for(const invalid of [null,{results:[]},{code:"VENDOR_READ_BUSY"}, {...response(), summary:undefined}])
  assert.throws(()=>readSpendPayload(invalid,2026),/invalid/);
});
test("invalid aggregate values and incorrect scopes fail closed",()=>{
 for(const fields of [{total_vendors:null},{total_vendors:-1},{total_vendors:"1093"},{total_spend:null},{total_spend:Infinity},{returned_vendor_count:100},{national_completeness_certified:true},{total_spend_scope:"returned_rows"}]){
  const data=response();Object.assign(data.summary,fields);assert.throws(()=>readSpendPayload(data,2026),/invalid/);
 }
});
test("invalid source data or geography totals rejected",()=>{
 const data=response();data.results[0].source="modeled_baseline";assert.throws(()=>readSpendPayload(data,2026),/invalid/);
 const bad=response();bad.states[0].total_amount=null;assert.throws(()=>readSpendPayload(bad,2026),/invalid/);
});
test("actual empty import response remains distinct from unavailable and loading",()=>{
 const data=response();
 Object.assign(data.summary,{total_vendors:0,active_vendors:0,states_covered:0,categories_covered:0,total_spend:0,returned_vendor_count:0});
 Object.assign(data,{results:[],states:[],categories:[],data_status:"no_visible_imported_records"});
 const result=readSpendPayload(data,2026);
 assert.equal(spendStatus(result,false,""),"No visible imports");
 assert.equal(spendMoney(result.summary.total_spend),"$0.00");
 assert.equal(spendStatus(null,false,"timeout"),"Unavailable");
 assert.equal(spendStatus(null,true,""),"Loading");
 assert.equal(spendMoney(null),"—");assert.equal(spendMoney(undefined),"—");
});
test("group sample never substitutes zero for unavailability or no matching loaded rows",()=>{
 assert.deepEqual(spendGroupMetric([],false),{count:null,spend:null});
 assert.deepEqual(spendGroupMetric([],true),{count:0,spend:null});
 assert.deepEqual(spendGroupMetric([row("credit","TX",-10)],true),{count:1,spend:-10});
});
test("geography aggregates include records not represented in loaded payee list",()=>{
 const data=response();data.states.push({state:"DC",vendor_count:8,transaction_count:15,total_amount:992});
 const states=observedStateIndex(data,{TX:"Texas",CA:"California",DC:"District of Columbia"},s=>s);
 assert.equal(states.get("TX").vendor_count,98);
 assert.equal(states.get("DC").total_amount,992);
 assert.equal(stateEvidence(states.get("DC")).status.label,"Reported evidence");
 assert.equal(stateEvidence(undefined).coverage_score,null);
});
test("ambiguous state aliases not combined and non-US geographic groups not mapped",()=>{
 const data=response();data.states.push({state:"Texas",vendor_count:45,transaction_count:20,total_amount:9},{state:"National",vendor_count:2,transaction_count:2,total_amount:2});
 const states=observedStateIndex(data,{TX:"Texas",CA:"California"},s=>s==="Texas"?"TX":s);
 assert.equal(states.get("TX"),null);assert.equal(states.has("National"),false);
 assert.equal(stateEvidence(null,true).status.label,"Multiple geographic groups");
});
test("pages consume the full aggregate and do not reintroduce totals from loaded rows or the modeled baseline",()=>{
 for (const name of ["Vendors","VendorCoverageMap"]){
  const source=fs.readFileSync(new URL(`../src/pages/${name}.jsx`,import.meta.url),"utf8");
  assert.match(source,/readSpendPayload\(data,\s*(?:filters\.cycle|cycle)\)/);
  assert.match(source,/fecData\?\.summary\.total_spend/);
  assert.match(source,/fecData\?\.summary\.total_vendors/);
  assert.match(source,/fecData\?\.summary\.states_covered/);
  assert.match(source,/observedStateIndex\(data,/);
  assert.doesNotMatch(source,/total(?:Fec)?Spend\s*=\s*(?:allVendors|fecRows)\.reduce/);
  assert.doesNotMatch(source,/value="51"|readinessScore|% Ready/);
  assert.match(source,/Loaded-row subtotal/);
 }
});
test("results are keyed to filters/cycle and old asynchronous requests are cancelled",()=>{
 const network=fs.readFileSync(new URL("../src/pages/Vendors.jsx",import.meta.url),"utf8");
 assert.match(network,/fecResult\?\.key === fecKey/);
 assert.match(network,/JSON.stringify\(\[filters\.cycle,filters\.q,filters\.state,filters\.category\]\)/);
 assert.match(network,/directoryResult\?\.key === directoryKey/);
 assert.match(network,/controller\.abort\(\)/);
 const map=fs.readFileSync(new URL("../src/pages/VendorCoverageMap.jsx",import.meta.url),"utf8");
 assert.match(map,/result\?\.cycle === String\(cycle\)/);
 assert.match(map,/controller\.abort\(\)/);
 assert.doesNotMatch(map,/api\.vendors\(/);
});
