import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../src/pages/ElectionMap.jsx", import.meta.url), "utf8");
const click = source.match(/  const selectCandidate = \(candidate\) => \{[\s\S]*?\n  \};/)?.[0];
const effect = source.match(/  useLayoutEffect\(\(\) => \{\n    const pending = pendingDonorScroll\.current;[\s\S]*?\n  \}, \[detail, detailKey, selectedCandidate\]\);/)?.[0];
assert.ok(click && effect, "explicit candidate click and post-commit scroll effect are wired");

function harness({reduced=false, section=true}={}) {
  const calls = [], candidate = {candidate_id:"fixture"};
  const c = vm.createContext({
    pendingDonorScroll:{current:null},
    detailKey:"scope-a", detail:null, selectedCandidate:null,
    selectedOverlay:{state:"LA",office:"House"}, candidate,
    window:{matchMedia:()=>({matches:reduced})},
    document:{getElementById:id=>{
      assert.equal(id,"election-donors-section");
      return section ? {scrollIntoView:options=>calls.push([options.behavior,options.block])} : null;
    }},
  });
  c.setDrilldown = value => { c.detail={key:c.detailKey,value}; c.selectedCandidate=value.candidate; };
  c.useLayoutEffect = fn => { c.commit=fn; };
  vm.runInContext(click+"\n"+effect,c);
  return {c,candidate,calls,select:()=>vm.runInContext("selectCandidate(candidate)",c)};
}
test("actual candidate card callback targets the mounted donor section",()=>{
  assert.match(source,/onClick=\{\(\) => onSelect\(candidate\)\}/);
  assert.match(source,/onSelect=\{selectCandidate\}/);
  assert.match(source,/id="election-donors-section"/);
});
test("candidate click selects first and scrolls once only after commit, including repeat clicks",()=>{
  const h=harness();
  h.select();
  assert.equal(h.c.detail.value.candidate,h.candidate);
  assert.deepEqual(h.calls,[]);
  h.c.commit();
  assert.deepEqual(h.calls,[["smooth","start"]]);
  h.c.commit();
  assert.equal(h.calls.length,1);
  h.select();
  h.c.commit();
  assert.equal(h.calls.length,2);
});
test("initial or implicit selection never scrolls; stale cycle/filter or mismatched candidate intent is discarded",()=>{
  const h=harness();
  h.c.commit();
  h.c.selectedCandidate=h.candidate;
  h.c.commit();
  assert.deepEqual(h.calls,[]);
  h.select();
  h.c.detailKey="scope-b";
  h.c.commit();
  assert.deepEqual(h.calls,[]);
  assert.equal(h.c.pendingDonorScroll.current,null);
  h.select();
  h.c.selectedCandidate={candidate_id:"other"};
  h.c.commit();
  assert.deepEqual(h.calls,[]);
});
test("reduced motion jumps without animation and an absent section does not throw",()=>{
  const h=harness({reduced:true});
  h.select(); h.c.commit();
  assert.deepEqual(h.calls,[["instant","start"]]);
  const absent=harness({section:false});
  absent.select();
  assert.doesNotThrow(()=>absent.c.commit());
});
test("invalid candidate selections do not queue a scroll",()=>{
  const h=harness();
  h.c.selectedOverlay=null;
  h.select(); h.c.commit();
  assert.deepEqual(h.calls,[]);
  assert.equal(h.c.pendingDonorScroll.current,null);
});
