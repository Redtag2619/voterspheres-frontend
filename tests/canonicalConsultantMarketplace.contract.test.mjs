import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readConsultantDirectory,validateDirectory,directoryError,safeWebsite,safeContactHref} from '../src/lib/consultantDirectoryRead.mjs';
const params={q:'',contact:'all',limit:25,offset:0};
const result={directory_key:'directory:web:example.com',name:'Fixture Firm',source:'sourced_company_directory',website:'https://example.com/',directory_source_url:'https://example.com/',contact_source_urls:{website:'https://example.com/',email:'https://example.com/'},phone:null,email:'info@example.com',contact_status:'partial',professional_qualification_status:'review_required',availability_status:'not_confirmed',contact_delivery_status:'not_verified',directory_review_status:'curated_identity_metadata_reconciled',fec_link_status:'not_established_by_directory'};
const fixture=()=>({ok:true,source:'sourced_company_directory',mode:'canonical_consultant_directory',total:1,unfiltered_total:1,limit:25,offset:0,has_more:false,held_profiles:0,summary:{total:1,phone:0,email:1,both:0,at_least_one:1,neither:0,website:1,partial:1},results:[structuredClone(result)],professional_qualification_verified:false,availability_verified:false,contact_delivery_verified:false,ranked:false});
test('single explicit canonical GET, with cancellation, no aliases or historical fallback',async()=>{
 let calls=0;const controller=new AbortController();
 const actual=await readConsultantDirectory({get:async(path,options)=>{calls++;assert.equal(path,'/consultants/directory');assert.deepEqual(options,{params,signal:controller.signal,timeout:25000,skipWorkspaceInjection:true});return {data:fixture()};}},params,controller.signal);
 assert.equal(calls,1);assert.equal(actual.results[0].name,'Fixture Firm');
});
test('rejects demo, malformed aggregate, missing provenance, duplicates and unsupported ranking',()=>{
 for(const change of [d=>d._demo=true,d=>d.total=0,d=>d.summary.both=2,d=>d.results[0].contact_source_urls.email=null,d=>d.ranked=true,d=>d.results[0].website='javascript:alert(1)',d=>d.results[0].contact_status='complete',d=>d.has_more=true,d=>d.results.push(d.results[0])]){
  const d=fixture();change(d);assert.throws(()=>validateDirectory(d,params),{code:'INVALID_DIRECTORY_RESPONSE'});
 }
});
test('genuine empty filter distinct from failed reads and retained global summary',()=>{
 const d=fixture();d.total=0;d.results=[];assert.equal(validateDirectory(d,{...params,q:'missing'}).summary.total,1);
 assert.throws(()=>validateDirectory(null,params));assert.throws(()=>validateDirectory({ok:false},params));
});
test('HTTP failure propagates; message safe, no confidential error content',async()=>{
 let calls=0;await assert.rejects(readConsultantDirectory({get:async()=>{calls++;throw Error('secret');}},params));assert.equal(calls,1);
 assert.match(directoryError({response:{status:404}}),/not deployed/);assert(!directoryError(Error('secret')).includes('secret'));
});
test('source and contact links reject unsupported schemes and injection',()=>{
 assert.equal(safeWebsite('javascript:alert(1)'),null);assert.equal(safeWebsite('https://user:pw@example.com'),null);
 assert.equal(safeContactHref('email','info@example.com?subject=bad'),null);assert.equal(safeContactHref('email','info@example.com'),'mailto:info@example.com');
 assert.equal(safeContactHref('phone','(555) 123-4567'),'tel:5551234567');assert.equal(safeContactHref('phone','555\n123'),null);
});
test('default curated view, explicit legacy toggle, loading/empty/unavailable separate, aborts old reads',()=>{
 const s=fs.readFileSync(new URL('../src/pages/ConsultantMarketplace.jsx',import.meta.url),'utf8');
 assert.match(s,/\[legacy,setLegacy\]=useState\(false\)/);assert.match(s,/if\(legacy\)return/);assert.match(s,/<CuratedDirectory\/>/);
 assert.match(s,/read\?\.key===key/);assert.match(s,/active=false;controller\.abort\(\)/);
 assert.match(s,/role="status"/);assert.match(s,/role="alert"/);assert.match(s,/paginationLabel\(data\)/); const labels=fs.readFileSync(new URL('../src/lib/consultantMarketplacePresentation.mjs',import.meta.url),'utf8');assert.match(labels,/No curated profiles match/);assert.match(s,/not a quality ranking/);
 assert(!s.includes('enrichVisible'));assert(!s.includes('fallbackData'));
 const old=fs.readFileSync(new URL('../src/pages/ConsultantMarketplaceLegacy.jsx',import.meta.url),'utf8');assert.match(old,/enrichVisible/);
});
