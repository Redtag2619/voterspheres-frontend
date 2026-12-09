import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {EMPTY_CONSULTANT_FILTERS,consultantFilterOptions,filterConsultants,filterConsultantPanel,hasConsultantFilters} from '../src/lib/consultantIntelFilters.js';
const rows=[
 {id:1,name:'José Smith',firm_name:'Blue Sky LLC',state:'NY',category:'Digital',contact_status:'partial'},
 {id:2,name:'Jane Smith',firm_name:'Blue Sky Media',state:'PA',category:'Media + Advertising',contact_status:'complete'},
 {id:3,name:'Same Name',firm_name:'Other Firm',state:'ny',category:'Digital'},
 {id:4,name:'Same Name',state:null,category:null,contact_status:'missing'}
];
test('search matches consultant and firm words, ignoring case, accents and surrounding spaces',()=>{
 assert.deepEqual(filterConsultants(rows,{search:' JOSE  sky '}).map(row=>row.id),[1]);
 assert.deepEqual(filterConsultants(rows,{search:'smith'}).map(row=>row.id),[1,2]);
 assert.equal(filterConsultants(rows,{search:'does not exist'}).length,0);
});
test('state specialty and contact dropdowns intersect with search rather than replace it',()=>{
 assert.deepEqual(filterConsultants(rows,{search:'sky',state:'ny',category:'Digital',contact:'partial'}).map(row=>row.id),[1]);
 assert.equal(filterConsultants(rows,{search:'sky',state:'PA',category:'Digital'}).length,0);
 assert.deepEqual(filterConsultants(rows,{contact:'Not reported'}).map(row=>row.id),[3]);
});
test('dropdown values derive from reported fields; missing values are explicit and states deduplicate',()=>{
 const options=consultantFilterOptions(rows);assert.deepEqual(options.state,['Not reported','NY','PA']);
 assert.ok(options.contact.includes('Not reported'));assert.ok(options.category.includes('Digital'));
 assert.equal(options.state.filter(value=>value.toLowerCase()==='ny').length,1);
});
test('clear filters restores loaded results and helpers do not change input records',()=>{
 const before=structuredClone(rows);assert.deepEqual(filterConsultants(rows,EMPTY_CONSULTANT_FILTERS),rows);
 assert.equal(hasConsultantFilters(EMPTY_CONSULTANT_FILTERS),false);assert.equal(hasConsultantFilters({search:'  '}),false);
 assert.equal(hasConsultantFilters({state:'NY'}),true);assert.deepEqual(rows,before);
});
test('relationship panels match stable IDs, never equate two consultants sharing a name',()=>{
 const panel=[{consultant_id:'3',consultant_name:'Same Name'},{consultant_id:4,consultant_name:'Same Name'},{consultant_name:'Same Name'}];
 assert.deepEqual(filterConsultantPanel(panel,[rows[2]],true),[panel[0]]);
 assert.equal(filterConsultantPanel(panel,[],true).length,0);
 assert.equal(filterConsultantPanel(panel,rows,false),panel);
});
test('page binds loaded filters, result counts, clear and both panels without new provider requests',()=>{
 const source=fs.readFileSync(new URL('../src/pages/ConsultantIntel.jsx',import.meta.url),'utf8');
 assert.match(source,/filterConsultants\(consultants,filters\)/);
 assert.match(source,/visibleConsultantGroups\.map/);assert.match(source,/overlaps=\{visibleOverlaps\}/);assert.match(source,/exposure=\{visibleExposure\}/);
 assert.match(source,/setFilters\(\{\.\.\.EMPTY_CONSULTANT_FILTERS\}\)/);assert.match(source,/This is not a search of the full national directory/);
 assert.match(source,/role="search"/);assert.match(source,/aria-live="polite"/);
 assert.match(source,/setExpandedId\(null\)/);
 assert.doesNotMatch(source,/params:.*filters\./);
});
