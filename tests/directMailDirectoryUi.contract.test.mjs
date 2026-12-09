import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {filterConsultants,consultantFilterOptions,filterConsultantPanel} from '../src/lib/consultantIntelFilters.js';
const directory=[{directory_id:'web:thepivot.com',name:'The Pivot Group',firm_name:'The Pivot Group',state:'DC',category:'Direct Mail',contact_status:'Published (unverified)'}];
test('directory entries participate in shared filters but never become FEC consultant identities',()=>{
 assert.equal(filterConsultants(directory,{search:'pivot',category:'Direct Mail',state:'DC'}).length,1);
 assert.equal(filterConsultants(directory,{contact:'Published (unverified)'}).length,1);
 assert.ok(consultantFilterOptions(directory).category.includes('Direct Mail'));
 assert.equal(filterConsultantPanel([{consultant_id:17303}],directory,true).length,0);
});
test('page fetches catalog independently with stale-response guard and refuses incomplete result sets',()=>{
 const source=fs.readFileSync(new URL('../src/pages/ConsultantIntel.jsx',import.meta.url),'utf8');
 assert.match(source,/\/consultants\/direct-mail-directory/);assert.match(source,/let current=true/);assert.match(source,/return \(\)=>\{current=false;\}/);
 assert.match(source,/Number\(data.total\)!==data.results.length/);assert.match(source,/filterConsultants\(directoryRows,filters\)/);
 assert.match(source,/consultantFilterOptions\(\[\.\.\.consultants,\.\.\.directoryRows\]\)/);
 assert.match(source,/rows=\{visibleDirectory\}/);assert.match(source,/\[directoryReload\]/);
});
test('directory component exposes sources and business contacts without scoring or unsupported profile links',()=>{
 const source=fs.readFileSync(new URL('../src/components/consultants/DirectMailDirectory.jsx',import.meta.url),'utf8');
 assert.match(source,/row.directory_id/);assert.match(source,/Recovered payment evidence, where shown, is a dated and limited snapshot/);
 assert.match(source,/source.label/);assert.match(source,/role="alert"/);assert.match(source,/No directory listings match/);
 assert.doesNotMatch(source,/influence_score|total_fec_disbursements|relationship-graph|\/consultants\/\$\{/);
});
