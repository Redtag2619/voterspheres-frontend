import test from 'node:test';
import assert from 'node:assert/strict';
import {filterDirectory, vendorCategory, labels} from '../src/lib/vendorCategories.js';
import {businessCategories} from '../src/lib/vendorCategoryMap.js';

function business(domain, vendor_name) {
  return {source:'sourced_company_directory', vendor_name, category:'Political services',
    website:'https://www.'+domain+'/contact', notes:JSON.stringify({directory_profile:'directory:web:'+domain})};
}
const mele=business('meleprinting.com','Mele Printing');
const agency=business('axiomstrategies.com','Axiom Strategies');
const platform=business('anedot.com','Anedot');
const committee={source:mele.source,category:'Political organization',notes:{entity_type:'political_committee',
  directory_profile:'directory:fec:C00000935',committee_id:'C00000935',identity_source_url:'https://www.fec.gov/data/committee/C00000935/'}};
const rows=[mele,agency,platform,committee];
test('four exclusive categories support rows without external_id',()=>{
  assert.deepEqual(rows.map(vendorCategory),['mail','consultants','businesses','organizations']);
  assert.deepEqual(filterDirectory(rows).counts,{all:4,mail:1,consultants:1,businesses:1,organizations:1,review:0});
});
test('Mele Printing remains searchable by name and domain only in the intended category',()=>{
  assert.deepEqual(filterDirectory(rows,'mail',' MELE ').matches,[mele]);
  assert.deepEqual(filterDirectory(rows,'mail','meleprinting.com').matches,[mele]);
  assert.deepEqual(filterDirectory(rows,'consultants','Mele').matches,[]);
});
test('committee search and registration metadata survive filtering',()=>{
  const copy=structuredClone(rows);
  assert.deepEqual(filterDirectory(rows,'organizations','c00000935').matches,[committee]);
  assert.deepEqual(rows,copy);
});
test('invalid identities, unreviewed domains and FEC namesakes are not automatically assigned',()=>{
  for(const v of [business('unknown.example','Mele Printing'),{...mele,notes:null},
    {...mele,source:'fec_schedule_b'},{...mele,external_id:'directory:web:another.org'}])
    assert.equal(vendorCategory(v),'review');
});
test('mapped business domains validate against all registered category keys',()=>{
  for(const [id,key] of Object.entries(businessCategories)){
    assert.ok(['mail','consultants','businesses'].includes(key) && labels[key]);
    assert.equal(vendorCategory(business(id.slice(14),'Example')),key);
  }
});
