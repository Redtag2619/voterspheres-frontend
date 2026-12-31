import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ELECTION_MAP_CYCLES, readElectionMap, validateElectionMap, validateDonorCycle } from "../src/lib/electionMapCycleRead.mjs";
const mapFor = year => ({
  ok:true, cycle:year, candidate_row_limit:1000, candidate_rows_considered:1, candidate_row_limit_reached:false,
  summary:{trackedStates:1,overlays:1},
  battlegrounds:[{state:"LA",office:"House",cycle:year,candidates:[{candidate_id:"H0LA00001",election_year:year}]}]
});
test("all four supported years go to the map API as explicit query parameters",async()=>{
  const calls=[];
  for (const cycle of ELECTION_MAP_CYCLES) {
    const result=await readElectionMap({get:async(url,options)=>{calls.push({url,options});return {data:mapFor(Number(cycle))};}},cycle);
    assert.equal(result.cycle,Number(cycle));
    assert.deepEqual(calls.at(-1),{url:"/intelligence/map",options:{timeout:8000,params:{cycle}}});
  }
  await assert.rejects(()=>readElectionMap({get:()=>assert.fail("invalid year fetched")},"2027"),/Unsupported/);
});
test("mismatched, legacy untagged, malformed and failed map results cannot be rendered as current data",()=>{
  for(const body of [
    mapFor(2026),
    {...mapFor(2028),cycle:undefined},
    {...mapFor(2028),ok:false},
    {...mapFor(2028),candidate_row_limit_reached:true},
    {...mapFor(2028),summary:{trackedStates:2,overlays:1}},
    {...mapFor(2028),battlegrounds:mapFor(2026).battlegrounds},
    {...mapFor(2028),battlegrounds:[{...mapFor(2028).battlegrounds[0],candidates:mapFor(2026).battlegrounds[0].candidates}]}
  ]) assert.throws(()=>validateElectionMap(body,"2028"));
});
test("genuine empty year differs from a transport failure",async()=>{
  const empty={...mapFor(2032),candidate_rows_considered:0,summary:{trackedStates:0,overlays:0},battlegrounds:[]};
  assert.equal(validateElectionMap(empty,"2032").battlegrounds.length,0);
  await assert.rejects(()=>readElectionMap({get:async()=>{throw Error("transport");}},"2032"),/transport/);
});
test("donor metadata must agree with requested cycle when present; legacy untagged responses remain compatible",()=>{
  assert.doesNotThrow(()=>validateDonorCycle({results:[]},"2028"));
  assert.doesNotThrow(()=>validateDonorCycle({results:[{cycle:"2028"}],summary:{cycle:2028}},"2028"));
  for(const response of [{cycle:2026,results:[]},{summary:{cycle:2026},results:[]},{results:[{election_year:2026}]},{ok:false,results:[]},{results:null}]) {
    assert.throws(()=>validateDonorCycle(response,"2028"));
  }
});
test("page binds a single donor preview request, preserves the national reset, and refreshes the selected year without clearing filters",()=>{
  const source=fs.readFileSync(new URL("../src/pages/ElectionMap.jsx",import.meta.url),"utf8");
  assert.match(source,/id="election-map-cycle"[^>]*value=\{cycle\}/);
  assert.match(source,/ELECTION_MAP_CYCLES\.map/);
  assert.match(source,/readElectionMap\(api, cycle\)/);
  assert.match(source,/mapResponse\.key !== requestKey/);
  assert.match(source,/JSON\.stringify\(\[requestKey, selectedOverlay\.state/);
  assert.equal((source.match(/state: stateAbbr,\s+cycle,/g)||[]).length,1);
  assert.equal((source.match(/readMapDonorPreview\(api,/g)||[]).length,1);
  assert.doesNotMatch(source,/cycle: "2026"/);
  assert.match(source,/const resetNationalView = \(\) => \{\s*updateRoute\(\{\.\.\.route,state:"",office:""\}\);\s*setDrilldown\(null\);/);
  assert.match(source,/const refreshMap = \(\) => \{\s*hideTooltip\(\);\s*setRevision/);
});
