import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {opportunityCreateUrl,safeEvidenceUrl,draftFrom,opportunityTaskUrl} from '../src/lib/opportunityWorkflow.js';
test('creation uses typed stable references and refuses modeled or grouped vendor identifiers',()=>{
  assert.equal(opportunityCreateUrl('candidate',12),'/revenue-pipeline/opportunities/new?kind=candidate&key=12');
  assert.equal(opportunityCreateUrl('directory','web:thepivot.com'),'/revenue-pipeline/opportunities/new?kind=directory&key=web%3Athepivot.com');
  for(const id of ['baseline-TX-Mail','fec-payee-name','',null,'1;DROP',1.5,9999999999])assert.equal(opportunityCreateUrl('vendor',id),null);
  assert.equal(opportunityCreateUrl('group',12),null);
  assert.equal(opportunityTaskUrl({id:7,workspace_id:1}),'/command-center?source=campaign-overview&workspace_id=1&task_id=7');
  assert.equal(opportunityTaskUrl({id:7}),'/command-center');
});
test('source links cannot execute markup or redirect through credentials, protocols or backslashes',()=>{
  for(const value of ['javascript:alert(1)','data:text/html,test','//other.example','/\\other.example','https://u:p@example.org','/path\n//host'])assert.equal(safeEvidenceUrl(value),null);
  assert.equal(safeEvidenceUrl('/candidates?record_id=1'),'/candidates?record_id=1');
  assert.equal(safeEvidenceUrl('https://www.fec.gov/data/'),'https://www.fec.gov/data/');
});
test('draft contains owner-maintained fields, separate from changing source data',()=>{
  assert.deepEqual(draftFrom({title:'Research lead',stage:'proposal',owner_user_id:3,notes:'Retain',next_step:'Call',current_source:{notes:'Overwrite'}}),{title:'Research lead',stage:'proposal',owner_user_id:'3',notes:'Retain',next_step:'Call'});
});
test('existing pages retain current components and add opportunity navigation under the existing pipeline access rule',()=>{
  const read=file=>fs.readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
  assert.match(read('App.jsx'),/path="\/revenue-pipeline\/opportunities\/:id"/);
  assert.match(read('pages/Candidates.jsx'),/CreateOpportunityLink kind="candidate" entityKey=\{detailCandidate\?\.id\}/);
  assert.match(read('pages/ConsultantIntel.jsx'),/getConsultantId\(consultant\)/);
  assert.match(read('components/consultants/DirectMailDirectory.jsx'),/kind="directory" entityKey=\{row.directory_id\}/);
  const vendor=read('pages/Vendors.jsx');assert.match(vendor,/opportunity_record_id: row.id/);assert.match(vendor,/<VendorOpportunityAction vendor=\{vendor\} cycle=\{cycle\}/);
  const page=read('pages/OpportunityWorkspace.jsx');assert.match(page,/revision:data.opportunity.revision/);assert.match(page,/review_source_hash:data.current_source\?\.hash/);assert.match(page,/Reload and discard unsaved edits/);assert.doesNotMatch(page,/dangerouslySetInnerHTML|localStorage.*notes/);
});
