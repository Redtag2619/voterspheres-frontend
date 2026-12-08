import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pacShareLabel,pacCoverageLabel} from '../src/lib/pacCoverage.js';
test('no named evidence remains unknown, including partial, failed and unavailable scans',()=>{
 for(const status of ['not_checked','in_progress','failed','unavailable','outside_scope'])assert.equal(pacShareLabel({receipts:100,pac_contributions:[],pac_coverage:{status}}),'Not assessed');
});
test('a published empty scoped scan can display observed zero, with an explicit scope label',()=>{
 const row={receipts:100,pac_contributions:[],pac_coverage:{status:'scoped_scan_finished',has_publication:true}};
 assert.equal(pacShareLabel(row),'0% observed');assert.equal(pacCoverageLabel(row),'Scoped scan finished');
});
test('legacy and published positive amounts remain qualified as observed',()=>{
 assert.equal(pacShareLabel({receipts:100,pac_contributions:[{amount:'12.25'}]}),'12% observed');
 assert.equal(pacShareLabel({receipts:0,pac_contributions:[{amount:'12.25'}]}),'Receipts unavailable');
 assert.equal(pacCoverageLabel({pac_contributions:[{amount:1}]}),'Legacy limited evidence');
});
test('both dashboards show coverage notice and retain per-candidate coverage fields',()=>{
 for(const name of ['FundraisingDashboard','CampaignFinanceIntelligencePlatform']){
  const s=fs.readFileSync(new URL(`../src/pages/${name}.jsx`,import.meta.url),'utf8');
  assert.match(s,/<PacCoverageNotice/);assert.match(s,/pacShareLabel/);assert.doesNotMatch(s,/Math\.round\(receipts \* 0\.(16|52|21|07|04)\)/);
 }
 const finance=fs.readFileSync(new URL('../src/pages/CampaignFinanceIntelligencePlatform.jsx',import.meta.url),'utf8');assert.match(finance,/pac_coverage: row\.pac_coverage/);
});
test('coverage explains scope, missing evidence, publication freshness and prior-publication refresh',()=>{
 const s=fs.readFileSync(new URL('../src/components/finance/PacCoverageNotice.jsx',import.meta.url),'utf8');
 for(const text of ['Missing evidence is unknown','independent expenditures','Receipt cutoff','prior publication shown'])assert.ok(s.includes(text));
});

test('queued and attribution limitations have explicit labels without assessed zero',()=>{
 for(const [status,label] of [['queued','Queued — not started'],['no_qualifying_committee','No qualifying committee found'],['attribution_review_required','Attribution review required']]){
  const row={pac_coverage:{status,has_publication:false},pac_contributions:[]};
  assert.equal(pacCoverageLabel(row),label);assert.equal(pacShareLabel(row),'Not assessed');
 }
});
