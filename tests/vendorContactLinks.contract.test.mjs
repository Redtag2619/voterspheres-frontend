import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {vendorContactLinks} from '../src/lib/vendorContactLinks.js';
test('saved website email phone produce explicit click targets',()=>{
 const links=vendorContactLinks({website:'example.org',email:'person@example.org',phone:'+1 (504) 555-1234'});
 assert.deepEqual(links.map(link=>link.href),['https://example.org/','mailto:person%40example.org','tel:+15045551234']);
});
test('missing contacts and modeled records never receive invented information',()=>{
 assert.deepEqual(vendorContactLinks(null),[]);assert.deepEqual(vendorContactLinks({}),[]);assert.deepEqual(vendorContactLinks({source:'modeled_baseline',website:'example.org'}),[]);
});
test('unsafe contact values are shown as saved text and never actionable links',()=>{
 for(const website of ['javascript:alert(1)','data:text/html,test','https://user:secret@example.org','https://example.org\nother','file:///tmp/test'])assert.equal(vendorContactLinks({website})[0].href,null);
 for(const email of ['person@example.org?bcc=other@example.org','person@example.org\r\nBcc: other@example.org'])assert.equal(vendorContactLinks({email})[0].href,null);
 assert.equal(vendorContactLinks({phone:'5551234;ext=99'})[0].href,null);
});
test('email fallback is preserved and URL links do not send mail or place calls automatically',()=>{
 assert.equal(vendorContactLinks({contact_email:'saved@example.org'})[0].href,'mailto:saved%40example.org');
 const source=fs.readFileSync(new URL('../src/components/vendors/VendorContactLinks.jsx',import.meta.url),'utf8');assert.match(source,/noopener noreferrer/);assert.match(source,/background:contact.type==='website'\?'#ff9636'/);assert.doesNotMatch(source,/api\.|fetch\(|dangerouslySetInnerHTML/);
});
test('cards and opportunity source preview share contacts without changing opportunity references or save payloads',()=>{
 const action=fs.readFileSync(new URL('../src/components/vendors/VendorOpportunityAction.jsx',import.meta.url),'utf8');assert.match(action,/<VendorContactLinks vendor=\{vendor\}/);assert.match(action,/opportunityCreateUrl\(ref.kind,ref.key\)/);
 const workspace=fs.readFileSync(new URL('../src/pages/OpportunityWorkspace.jsx',import.meta.url),'utf8');assert.match(workspace,/<VendorContactLinks vendor=\{source.fields\}/);assert.match(workspace,/source_hash:data.hash/);assert.match(workspace,/stageDraftPayload\(form\)/);
});
