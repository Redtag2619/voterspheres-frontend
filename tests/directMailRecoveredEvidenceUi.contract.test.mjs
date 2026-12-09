import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {evidenceMoney,evidenceImageUrl,evidenceZip,evidenceForDirectoryRow} from '../src/lib/directMailRecoveredEvidence.js';
const row=()=>({directory_id:'web:thepivot.com',recovered_fec_evidence:{directory_id:'web:thepivot.com',status:'limited_recovered_snapshot',payments:['2026-02-17','2026-03-04','2026-03-23'].map((date,i)=>({date,sub_id:'408242026158465928'+i,amount:'50595.6',committee_id:'C00648493',candidate:{cycle:2026,fec_id:'H8IL06139'}}))}});
test('money formats source strings to exact cents without numeric coercion',()=>{
 assert.equal(evidenceMoney('50595.6'),'$50,595.60');assert.equal(evidenceMoney('57642.32'),'$57,642.32');assert.equal(evidenceMoney('12345678901234567890.12'),'$12,345,678,901,234,567,890.12');
 assert.equal(evidenceMoney(null),'Amount unavailable');assert.equal(evidenceMoney(0),'Amount unavailable');assert.equal(evidenceMoney('0'),'$0.00');
});
test('image links are fixed to FEC and ZIP formatting preserves digits',()=>{
 assert.equal(evidenceImageUrl('202608039899321441'),'https://docquery.fec.gov/cgi-bin/fecimg/?202608039899321441');assert.equal(evidenceImageUrl('javascript:alert(1)'),null);assert.equal(evidenceZip('200023627'),'20002-3627');
});
test('old API responses, other firms, duplicate IDs and mixed cycles cannot display Pivot evidence',()=>{
 assert.equal(evidenceForDirectoryRow({directory_id:'web:thepivot.com'}),null);assert.equal(evidenceForDirectoryRow({...row(),directory_id:'web:other.test'}),null);
 const a=row();a.recovered_fec_evidence.payments[1].sub_id=a.recovered_fec_evidence.payments[0].sub_id;assert.equal(evidenceForDirectoryRow(a),null);
 const b=row();b.recovered_fec_evidence.payments[0].candidate.cycle=2028;assert.equal(evidenceForDirectoryRow(b),null);assert.ok(evidenceForDirectoryRow(row()));
});
test('native expandable evidence retains limited scope, missing-data, amendment and historical association disclosures',()=>{
 const component=fs.readFileSync(new URL('../src/components/consultants/DirectMailRecoveredEvidence.jsx',import.meta.url),'utf8');
 for(const pattern of [/<details/,/<summary/,/key=\{payment.sub_id\}/,/not a verified zero/,/current client relationship/,/filing_review_status/,/Stored filing image/,/Recovered filing image/,/Street address not returned/,/memoed_subtotal/])assert.match(component,pattern);
 assert.doesNotMatch(component,/dangerouslySetInnerHTML|\.reduce\(|api\.(get|post)|influence_score/);
 const parent=fs.readFileSync(new URL('../src/components/consultants/DirectMailDirectory.jsx',import.meta.url),'utf8');assert.match(parent,/<DirectMailRecoveredEvidence row=\{row\}/);
});
