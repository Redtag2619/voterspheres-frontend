import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {marketplaceOpportunityVendorId,marketplaceWebsiteLabel,paginationLabel} from '../src/lib/consultantMarketplacePresentation.mjs';

const firm={directory_key:'directory:web:example.com',website:'https://www.example.com/',source:'sourced_company_directory',directory_review_status:'curated_identity_metadata_reconciled',vendor_id:'125',id:999,consultant_id:921,name:'Fixture firm'};
const page=fs.readFileSync(new URL('../src/pages/ConsultantMarketplace.jsx',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../src/pages/styles/ConsultantMarketplace.css',import.meta.url),'utf8');
test('curated create opportunity uses only the validated row vendor ID, never a name or legacy consultant ID',()=>{
 assert.equal(marketplaceOpportunityVendorId(firm),'125');
 assert.equal(marketplaceOpportunityVendorId({...firm,vendor_id:125}),'125');
 assert.equal(marketplaceOpportunityVendorId({...firm,vendor_id:undefined}),null);
 assert.equal(marketplaceOpportunityVendorId({...firm,directory_key:'directory:web:wrong.example.com'}),null);
});
test('no modeled, demo, held, or mismatched directory identity can be used as a source action',()=>{
 for(const edit of [{source:'modeled_baseline'},{source:'demo'},{source:'fec_schedule_b'},{_demo:true},{directory_review_status:'held'},{website:'https://wrong.example.com/'},{directory_key:'web:example.com'},{website:'http://127.0.0.1/'}])assert.equal(marketplaceOpportunityVendorId({...firm,...edit}),null);
 assert.equal(marketplaceOpportunityVendorId(null),null);
});
test('vendor ID is bounded by existing server integer reference rules',()=>{
 for(const id of [null,'',0,-1,'0','01','1.5',1.2,'2e3','baseline-TX-Mail','payee','1;DROP','2147483648',2147483648,'a4eb23b0-ccaf-11ee-8190-0242ac120002',{},[12],true])assert.equal(marketplaceOpportunityVendorId({...firm,vendor_id:id}),null);
 assert.equal(marketplaceOpportunityVendorId({...firm,vendor_id:'2147483647'}),'2147483647');
});
test('displayed website host is derived only from a safe canonical URL',()=>{
 assert.equal(marketplaceWebsiteLabel(firm.website),'example.com');
 assert.equal(marketplaceWebsiteLabel('https://sub.example.com/service?foo=bar'),'sub.example.com');
 assert.equal(marketplaceWebsiteLabel('http://192.168.0.1/'),null);
 assert.equal(marketplaceWebsiteLabel('javascript:alert(1)'),null);
});
test('pagination labels report the current page only, including empty and out-of-range results',()=>{
 assert.equal(paginationLabel(null),'');
 assert.equal(paginationLabel({offset:25,total:305,results:[{},{}]}),'Showing 26–27 of 305 matching profiles');
 assert.match(paginationLabel({total:0,results:[]}),/No curated profiles/);
 assert.match(paginationLabel({total:25,results:[]}),/No profiles on this page/);
});
test('each eligible curated profile reuses existing opportunity action, with no direct marketplace write',()=>{
 assert.match(page,/import CreateOpportunityLink from "\.\.\/components\/opportunities\/CreateOpportunityLink\.jsx"/);
 assert.match(page,/const vendorId=marketplaceOpportunityVendorId\(row\)/);
 assert.match(page,/vendorId\?<CreateOpportunityLink kind="vendor" entityKey=\{vendorId\}/);
 assert.match(page,/map\(row=><ConsultantCard key=\{row.directory_key\} row=\{row\}/);
 assert.doesNotMatch(page,/api\.(post|put|patch|delete)|fetch\(|localStorage|sessionStorage|createRevenueDeal|scoreConsultantOpportunit/);
});
test('preserves qualification source details, explicit unknown states and historical workflow',()=>{
 for(const text of ['Source-reviewed evidence','Qualification evidence is unavailable','Firm-published claim','Issuer-published record','Directory sources','Historical consultant data','not professional certification','not a quality ranking'])assert(page.includes(text));
 assert.match(page,/safeContactHref\(type,value\)/);
 assert.match(page,/safeWebsite\(url\)/);
 assert.match(page,/ConsultantMarketplaceLegacy\/>/);
 assert.match(page,/Controller|AbortController/);
 assert.match(page,/read\?\.key===key\?read:null/);
 assert.match(page,/aria-busy=\{!current\}/);
});
test('scoped CSS and responsive layouts preserve keyboard focus and bounded grid sizing',()=>{
 assert.match(page,/import "\.\/styles\/ConsultantMarketplace\.css"/);
 assert.match(page,/className="cm62"/);
 assert.match(css,/\.cm62\s+\.cm62-card-grid/);
 assert.match(css,/@media\s*\(max-width: 680px\)/);
 assert.match(css,/@container\s*\(max-width: 680px\)/);
 assert.match(css,/grid-template-columns: minmax\(0,1fr\)/);
 assert.match(css,/:focus-visible/);
 assert.match(css,/overflow-wrap: anywhere/);
 assert.doesNotMatch(css,/(?:^|\n)\s*(?:body|:root|html|\.vs-[\w-]+)\s*[{,]/);
});
