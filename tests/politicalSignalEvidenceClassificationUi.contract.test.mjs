import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {TYPES} from "../src/lib/politicalSignalDirectoryRead.mjs";
const page=fs.readFileSync(new URL("../src/pages/PoliticalNarrativeIntelligence.jsx",import.meta.url),"utf8");
test("manual observation form defaults to general, excludes published news and leaves news search options intact",()=>{
 assert.ok(TYPES.includes("news"));assert.ok(TYPES.includes("general"));
 assert.match(page,/const initialForm = \{title:"",summary:"",signal_type:"general"/);
 assert.match(page,/const manualTypes = TYPES\.filter\(x=>x!=="news"\)/);
 assert.match(page,/options=\{manualTypes\.map\(x=>\[x,typeLabel\(x\)\]\)\} all=\{null\}/);
 assert.match(page,/options=\{\[\.\.\.TYPES,"other"\]\.map/);
 assert.match(page,/!manualTypes\.includes\(form\.signal_type\)/);
});
test("manual records accessible under all signals, historical acceptance test label distinct, existing import remains explicit",()=>{
 assert.match(page,/Manual observations appear under All signals/);
 assert.match(page,/Manual signal saved\. View it under All signals\./);
 assert.match(page,/s === "acceptance_test" \? "Acceptance test \(historical\)"/);
 assert.match(page,/onClick=\{\(\)=>mutate\("import"\)\}/);
 assert.match(page,/api\.createPoliticalSignal\(/);
});
