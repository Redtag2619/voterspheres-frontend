import test from "node:test";
import assert from "node:assert/strict";
import { buildDirectoryQuery, readDirectoryPage, fecFilingsUrl } from "../src/lib/publicPowerRankingsDirectory.mjs";
const q = buildDirectoryQuery("2026",50,50,{q:"  Test ",state:"la",office:"House",party:"DEM"});
const row = (rank,id) => ({rank,candidate_id:id,name:id,election_year:2026,source:"FEC",receipts:100,cash_on_hand:null,coverage_end_date:"2026-09-30"});
function payload(results, overrides={}) {
  return {ok:true,schema:"public-power-rankings-directory-v1",cycle:2026,limit:50,offset:50,
    filters:{q:"Test",state:"LA",office:"House",party:"DEM"},total_national:300,total_matches:52,results,...overrides};
}
test("cycle and filter queries are normalized and page-specific",()=>{
  assert.deepEqual(q,{cycle:"2026",limit:50,offset:50,q:"Test",state:"LA",office:"House",party:"DEM"});
});
test("filtered rows preserve actual national ranks and unknown cash",()=>{
  const result=readDirectoryPage(payload([row(71,"H6LA00001"),row(98,"P80001571")]),q);
  assert.deepEqual(result.rows.map(r=>r.rank),[71,98]);assert.equal(result.rows[0].cash,null);
  assert.equal(result.totalNational,300);assert.equal(result.totalMatches,52);
});
test("FEC links support house senate and presidential IDs and reject malformed IDs",()=>{
  for (const id of ["H6LA00001","S6LA00001","P80001571"]) assert.equal(fecFilingsUrl(id,2026),`https://www.fec.gov/data/candidate/${id}/?cycle=2026&tab=filings`);
  for (const id of ["C00795450","","https://evil.example","H6LA00001/evil","P800015711"]) assert.equal(fecFilingsUrl(id,2026),null);
  assert.equal(fecFilingsUrl("H6LA00001","x&tab=bad"),"https://www.fec.gov/data/candidate/H6LA00001/?tab=filings");
});
test("mismatched cycle, offset, filters, counts, rows and legacy responses fail closed",()=>{
  const good=[row(71,"H6LA00001"),row(98,"P80001571")];
  for(const invalid of [
    {results:good},payload(good,{cycle:2028}),payload(good,{offset:0}),payload(good,{filters:{...q,state:"TX"}}),
    payload(good,{total_matches:301}),payload([good[0]]),payload([good[0],good[0]]),
    payload([...good].reverse()),payload([good[0],{...good[1],election_year:2028}])
  ]) assert.throws(()=>readDirectoryPage(invalid,q),/could not be validated/);
});
test("zero and out-of-range pages keep totals without fake rows",()=>{
  const zero=readDirectoryPage(payload([],{total_national:0,total_matches:0}),q);
  assert.deepEqual(zero,{rows:[],totalNational:0,totalMatches:0});
  const out=readDirectoryPage(payload([],{total_matches:40}),q);
  assert.equal(out.totalMatches,40);
});
