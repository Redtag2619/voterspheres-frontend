import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {vendorFilingLink} from '../src/lib/vendorFilingLink.js';
const number='202610199916201337';
test('valid references link only to the FEC image viewer',()=>{
 assert.deepEqual(vendorFilingLink({filing_image_number:number,filing_image_url:'https://other.test'}),{number,url:'https://docquery.fec.gov/cgi-bin/fecimg/?'+number});
 assert.equal(vendorFilingLink({image_number:number}).number,number);
});
test('unsafe, missing, numeric or contradictory image references do not render links',()=>{
 for(const value of [null,undefined,123456789012345678,'javascript:alert(1)','https://other.test'])assert.equal(vendorFilingLink({filing_image_number:value}),null);
 assert.equal(vendorFilingLink({filing_image_number:number,image_number:'202610199916201338'}),null);
 assert.equal(vendorFilingLink({image_number:number,filing_image_status:'conflicting_references'}),null);
});
test('image link is prominent, named, and opens safely in a separate tab',()=>{
 const source=fs.readFileSync(new URL('../src/components/consultants/VendorLinkedEvidence.jsx',import.meta.url),'utf8');
 assert.match(source,/href=\{filing.url\}/);assert.match(source,/target="_blank" rel="noopener noreferrer"/);assert.match(source,/background:'#ff9636'/);assert.match(source,/aria-label=\{`Open original FEC filing image/);assert.match(source,/FEC image reference:/);
});
