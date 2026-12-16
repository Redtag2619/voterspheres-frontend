import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {forecastSourceKeys,normalizeForecastEvidence,sourceCount,reportedPercent} from '../src/lib/forecastEvidence.js';
const payload=()=>({ok:true,build:'firm-forecast-evidence-1',firm_id:7,scope:'firmwide',availability:'available',forecast_availability:'available',sources:forecastSourceKeys.map(key=>({key,status:'available',count:0,records:[]}))});
test('API contract requires authenticated firm and rejects global or foreign payloads',()=>{
 const p=payload();assert.equal(normalizeForecastEvidence(p,7),p);
 for(const change of [{firm_id:8},{scope:'global'},{build:'legacy'},{ok:false},{sources:[]}])assert.throws(()=>normalizeForecastEvidence({...p,...change},7));
 assert.throws(()=>normalizeForecastEvidence(p,null));
});
test('unavailable sources are not rendered as zero and real saved zero values remain visible',()=>{
 assert.equal(sourceCount({status:'available',count:0}),'0');assert.equal(sourceCount({status:'unavailable',count:null}),'Unavailable');
 assert.equal(reportedPercent(0),'0%');for(const value of [null,undefined,'',false,'50',101,-1])assert.equal(reportedPercent(value),'Not reported');
});
test('malformed availability/counts and contradictory unavailable data fail validation',()=>{
 for(const change of [{status:'unknown'},{count:null},{count:-1},{status:'unscoped',count:0},{status:'missing',count:null,records:[{id:1}]}]){const p=payload();p.sources[0]={...p.sources[0],...change};assert.throws(()=>normalizeForecastEvidence(p,7));}
});
test('terminal uses one read-only API, aborts stale loads, resets per account and avoids global graph/recalculation',()=>{
 const code=fs.readFileSync(new URL('../src/pages/ExecutiveForecastDashboard.jsx',import.meta.url),'utf8');
 assert.match(code,/\/influence\/forecast\/evidence/);assert.match(code,/skipWorkspaceInjection:true/);assert.match(code,/controller.abort\(\)/);assert.match(code,/key=\{`\$\{auth.user.id\}:\$\{auth.user.firm_id\}`\}/);
 assert.doesNotMatch(code,/api\.post|api\.put|recalculate|PoliticalGraphContextPanel|setInterval|62\s*\+/);
 assert.match(code,/No readable firm-owned forecast source/);assert.match(code,/not election probabilities/);assert.match(code,/status==='available'/);
});
