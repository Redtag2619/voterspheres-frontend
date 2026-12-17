import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const source=fs.readFileSync(new URL('../src/components/consultants/VendorLinkedEvidence.jsx',import.meta.url),'utf8');
const wrapper=fs.readFileSync(new URL('../src/components/consultants/SharedConsultantEvidencePanel.jsx',import.meta.url),'utf8');
test('primary evidence is the exact published vendor/cycle endpoint without workspace injection',()=>{
 assert.match(source,/api.get\('\/vendor-fec\/evidence'/);assert.match(source,/skipWorkspaceInjection:true/);assert.match(source,/value.scope\?\.vendor!==vendor/);assert.match(source,/String\(row.cycle\)!==cycle/);assert.match(source,/row.vendor_name!==vendor/);
 assert.doesNotMatch(source,/api\.(post|put|patch|delete)|dangerouslySetInnerHTML/);
});
test('missing amount is distinct from zero, missing filing image is explicit, and source changes support reload',()=>{
 assert.match(source,/r.amount\?\?'Not recorded'/);assert.match(source,/filing-image reference was not retained/);assert.match(source,/Reload evidence/);assert.match(source,/setCursor\(data.next_cursor\)/);assert.match(source,/epoch.current!==generation/);
});
test('national archive stays optional and vendor switch resets primary evidence',()=>{
 assert.match(wrapper,/<VendorLinkedEvidence vendor=\{props.entityName\} cycle=\{props.cycle\}/);
 assert.match(wrapper,/open\?<VendorLedgerPanel/);assert.match(source,/key=\{JSON.stringify\(\[vendor,String\(cycle\)\]\)\}/);
});
