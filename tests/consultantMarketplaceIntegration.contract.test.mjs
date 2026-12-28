import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {safeWebsite,safeContactHref,directoryError} from '../src/lib/consultantDirectoryRead.mjs';
import {readQualifiedDirectory,SPECIALTIES} from '../src/lib/consultantQualificationRead.mjs';
import {qualificationCoverage,clearQualificationFilters,hasQualificationFilters} from '../src/lib/consultantMarketplaceState.mjs';

const params={q:'',contact:'all',limit:25,offset:0,specialty:'all',evidence:'all'};
const row=(host,id,status='documented')=>{
 const website='https://'+host+'/';
 const evidence={id:id.repeat(64),kind:'service',value:'data_analysis',source_kind:'firm_published',source_url:website,source_publisher:'Fixture publisher',source_observed_on:'2026-12-26',reviewed_on:'2026-12-26',valid_until:null,evidence_summary:'Synthetic contract evidence'};
 return {directory_key:'directory:web:'+host,name:'Fixture '+id,source:'sourced_company_directory',website,directory_source_url:website,contact_source_urls:{website},phone:null,email:null,contact_status:'missing',professional_qualification_status:'review_required',availability_status:'not_confirmed',contact_delivery_status:'not_verified',directory_review_status:'curated_identity_metadata_reconciled',fec_link_status:'not_established_by_directory',qualification_profile:{status,specialties:status==='documented'?['data_analysis']:[],evidence:status==='documented'?[evidence]:[]}};
};
function fixture(){
 return {ok:true,source:'sourced_company_directory',mode:'canonical_consultant_directory',total:2,unfiltered_total:2,limit:25,offset:0,has_more:false,held_profiles:1,summary:{total:2,phone:0,email:0,both:0,at_least_one:0,neither:2,website:2,partial:0},results:[row('example.com','a'),row('example.net','b','unreviewed')],professional_qualification_verified:false,availability_verified:false,contact_delivery_verified:false,ranked:false,qualification_summary:{schema:'cm3-reviewed-qualification-evidence-v1',status:'available',documented_profiles:1,unreviewed_profiles:1,published_claims:1,expired_claims:0,specialties:Object.entries(SPECIALTIES).map(([key,label])=>({key,label,count:key==='data_analysis'?1:0})),professional_quality_ranked:false,qualification_certification:false}};
}
const read=data=>readQualifiedDirectory({get:async()=>({data})},params);
test('coverage is calculated from current global visible-firm totals and excludes identity holds',async()=>{
 const data=await read(fixture());
 assert.deepEqual(qualificationCoverage(data),{visible:2,documented:1,unreviewed:1,activeClaims:1,held:1,percent:50});
 const current={...data,unfiltered_total:305,qualification_summary:{...data.qualification_summary,documented_profiles:300,unreviewed_profiles:5,published_claims:736}};
 assert.equal(qualificationCoverage(current).percent,98.36);
});
test('no coverage is shown while loading, on unavailable or old endpoint, or for zero denominator',()=>{
 assert.equal(qualificationCoverage(null),null);
 for(const status of ['unavailable','not_deployed'])assert.equal(qualificationCoverage({...fixture(),qualification_summary:{status}}),null);
 const d=fixture();d.unfiltered_total=0;d.qualification_summary.documented_profiles=0;
 assert.equal(qualificationCoverage(d).percent,null);
});
test('clear only qualification filters keeps applied search and contact selection',()=>{
 const original=Object.freeze({...params,q:'Fixture',contact:'complete',specialty:'data_analysis',evidence:'documented',offset:25});
 assert(hasQualificationFilters(original));
 const cleared=clearQualificationFilters(original);
 assert.deepEqual(cleared,{...params,q:'Fixture',contact:'complete'});
 assert(!hasQualificationFilters(cleared));
 assert.equal(original.offset,25);
});
test('known strictly bounded query and no workspace injection; invalid client scope, types and pagination never request',async()=>{
 let calls=0;
 const api={get:async()=>{calls++;return{data:fixture()};}};
 for(const edit of [{workspace_id:'1'},{firm_id:'1'},{limit:101},{offset:-1},{contact:'anything'},{specialty:'constructor'},{specialty:['data_analysis']},{evidence:'ranked'},{q:'z'.repeat(121)}]){
  await assert.rejects(()=>readQualifiedDirectory(api,{...params,...edit}),{code:'INVALID_DIRECTORY_REQUEST'});
 }
 assert.equal(calls,0);
 await readQualifiedDirectory(api,params);assert.equal(calls,1);
});
test('reject swapped canonical host identities and local or literal address links',async()=>{
 assert.equal(safeWebsite('https://www.example.com/'),'https://www.example.com/');
 for(const url of ['http://127.0.0.1/','http://0x7f000001/','https://10.1.2.3/','http://[::1]/','https://foo.local/','https://foo.internal/','https://u:p@example.com/','https://example.com./','https://exa\nmple.com/',' javascript:alert(1)'])assert.equal(safeWebsite(url),null);
 for(const edit of [d=>d.results[0].directory_key='directory:web:another.example.com',d=>d.results[0].website='http://127.0.0.1/',d=>d.results[0].directory_source_url='http://local.internal/',d=>d.results[0].contact_source_urls.website='http://10.0.0.1/']){
  const d=fixture();edit(d);await assert.rejects(()=>read(d),{code:'INVALID_DIRECTORY_RESPONSE'});
 }
});
test('reject facets understated relative to visible page, cross-profile duplicate IDs, and duplicate service meanings',async()=>{
 for(const edit of [
  d=>d.qualification_summary.specialties.find(s=>s.key==='data_analysis').count=0,
  d=>{d.results[1]=row('example.net','a');d.qualification_summary.documented_profiles=2;d.qualification_summary.unreviewed_profiles=0;d.qualification_summary.published_claims=2;d.qualification_summary.specialties.find(s=>s.key==='data_analysis').count=2;},
  d=>{d.results[0].qualification_profile.evidence.push({...d.results[0].qualification_profile.evidence[0],id:'b'.repeat(64)});d.qualification_summary.published_claims=2;}
 ]){
  const d=fixture();edit(d);await assert.rejects(()=>read(d),{code:'INVALID_QUALIFICATION_RESPONSE'});
 }
});
test('available evidence with validated counts remains distinct from failure',async()=>{
 const d=fixture();d.qualification_summary.status='unavailable';
 for(const key of ['documented_profiles','unreviewed_profiles','published_claims','expired_claims'])d.qualification_summary[key]=null;
 d.qualification_summary.specialties=[];
 d.results=d.results.map(r=>({...r,qualification_profile:{status:'unavailable',specialties:[],evidence:[]}}));
 const actual=await read(d);
 assert.equal(actual.results.length,2);assert.equal(qualificationCoverage(actual),null);
 assert.match(directoryError({code:'INVALID_QUALIFICATION_RESPONSE'}),/No unvalidated profiles/);
 assert.match(directoryError({response:{status:401}}),/Sign in again/);
});
test('unsafe or non-dialable phone/email strings are not rendered as contact actions',()=>{
 assert.equal(safeContactHref('phone','(504) 555-1212'),'tel:5045551212');
 assert.equal(safeContactHref('phone','.......'),null);
 assert.equal(safeContactHref('phone','123456'),null);
 assert.equal(safeContactHref('phone','0000000000'),null);
 assert.equal(safeContactHref('email','example@example.com'),'mailto:example@example.com');
 assert.equal(safeContactHref('email','a@example.com\nBcc:bad@example.net'),null);
});
test('page keeps existing historical tab and authenticated read, uses global metrics and explicit qualification recovery',()=>{
 const source=fs.readFileSync(new URL('../src/pages/ConsultantMarketplace.jsx',import.meta.url),'utf8');
 assert.match(source,/ConsultantMarketplaceLegacy/);
 assert.match(source,/readQualifiedDirectory\(api,filters,controller.signal\)/);
 assert.match(source,/controller.abort\(\)/);
 assert.match(source,/qualificationCoverage\(data\)/);
 assert.match(source,/Clear qualification filters/);
 assert.match(source,/setFilters\(clearQualificationFilters\)/);
 assert.doesNotMatch(source,/lastFacets|98\.36|736\b/);
 assert.match(source,/not a quality ranking/);
});
