import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {groupConsultantNames} from '../src/lib/consultantNameGroups.js';
import {filterConsultants,filterConsultantPanel} from '../src/lib/consultantIntelFilters.js';
test('same reported name appears in one group while separate consultant IDs and evidence survive',()=>{
 const rows=[{id:1,name:'THE PIVOT GROUP, INC.',website:'https://one.example',total_fec_disbursements:100,relationships:[{candidate_id:1,cycle:2026}]},{id:2,name:'the pivot group inc',website:'https://other.example',total_fec_disbursements:200,relationships:[{candidate_id:2,cycle:2028}]}],before=structuredClone(rows);
 const groups=groupConsultantNames(rows);assert.equal(groups.length,1);assert.equal(groups[0].members.length,2);assert.equal(groups[0].name_variants.length,2);assert.equal(groups[0].members[0],rows[0]);assert.equal(groups[0].members[1].relationships[0].cycle,2028);assert.equal('total_fec_disbursements' in groups[0],false);assert.deepEqual(rows,before);
});
test('different legal names remain separate and unnamed rows never establish a shared identity',()=>{
 const rows=[{id:1,name:'ABC LLC'},{id:2,name:'ABC Inc'},{id:3},{id:4,name:'   '},{id:5,name:'!!!'}];assert.equal(groupConsultantNames(rows).length,5);
});
test('name fallback, order and repeated render keys are stable without using domain as verified identity',()=>{
 const rows=[{id:9,firm_name:'Z Firm',website:'https://shared.example'},{id:8,consultant_name:'A Firm',website:'https://shared.example'},{id:7,name:'Z  Firm'}];const groups=groupConsultantNames(rows);assert.deepEqual(groups.map(g=>g.members.map(r=>r.id)),[[9,7],[8]]);assert.deepEqual(groups.map(g=>g.key),groupConsultantNames(rows).map(g=>g.key));
});
test('filtering precedes grouping, and panels still match exact original IDs',()=>{
 const rows=[{id:1,name:'Same',category:'Direct Mail',state:'NY'},{id:2,name:'Same',category:'Media',state:'DC'}];const filtered=filterConsultants(rows,{category:'Direct Mail'});const groups=groupConsultantNames(filtered);assert.equal(groups[0].members.length,1);assert.deepEqual(filterConsultantPanel([{consultant_id:1},{consultant_id:2}],filtered,true),[{consultant_id:1}]);
});
test('current page keeps archive and sourced directory while grouped cards use member-specific actions',()=>{
 const page=fs.readFileSync(new URL('../src/pages/ConsultantIntel.jsx',import.meta.url),'utf8');assert.match(page,/groupConsultantNames\(visibleConsultants\)/);assert.match(page,/visibleConsultantGroups\.map/);assert.match(page,/group\.members\.map/);assert.match(page,/profile=\{profilesById\[id\]\}/);assert.match(page,/onToggle=\{\(\) => toggleConsultant\(consultant\)\}/);assert.match(page,/<VendorLedgerPanel \/>/);assert.match(page,/<DirectMailDirectory/);assert.match(page,/no group spending total/);assert.doesNotMatch(page,/`name:\$\{String\(name\)/);
});
