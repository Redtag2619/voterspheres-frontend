import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {evidenceDate,candidateAssociations} from '../src/lib/committeeEvidenceDisplay.js';
test('date-only source dates retain their calendar day',()=>{
 assert.equal(evidenceDate('2025-12-31'),'Dec 31, 2025');assert.equal(evidenceDate('2025-12-23'),'Dec 23, 2025');
 assert.equal(evidenceDate('2025-12-31T00:00:00.000Z'),'Dec 31, 2025');assert.equal(evidenceDate('2025-02-30'),'Not reported');
});
test('different FEC IDs remain distinct associations despite matching candidate names',()=>{
 const label=candidateAssociations({evidence_associations:[{name:'BLAKE, MICHAEL',fec_candidate_id:'H6NY15183'},{name:'BLAKE, MICHAEL',fec_candidate_id:'H0NY15194'}]});
 assert.match(label,/H6NY15183/);assert.match(label,/H0NY15194/);
});
test('page withholds affected totals, retains copy disclosure and uses candidate state/party',()=>{
 const source=fs.readFileSync(new URL('../src/pages/DarkMoneyExposure.jsx',import.meta.url),'utf8');
 assert.match(source,/row.candidate_state, row.candidate_party/);assert.doesNotMatch(source,/row.state \|\| row.consultant_state/);
 assert.match(source,/Repeated source payload/);assert.match(source,/Source row IDs/);assert.match(source,/selectedReview\?"Review required"/);
 assert.match(source,/const date = evidenceDate/);
});
