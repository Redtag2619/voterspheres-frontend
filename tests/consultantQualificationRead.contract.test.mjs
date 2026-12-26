import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readQualifiedDirectory,validateQualificationLayer,SPECIALTIES} from '../src/lib/consultantQualificationRead.mjs';
const params={q:'',contact:'all',limit:25,offset:0,specialty:'all',evidence:'all'};
const c={id:'a'.repeat(64),kind:'service',value:'survey_research',source_kind:'firm_published',source_url:'https://example.com/',source_publisher:'Fixture',source_observed_on:'2026-12-26',reviewed_on:'2026-12-26',valid_until:null,evidence_summary:'Synthetic fixture'};
function fixture(){
 const row={directory_key:'directory:web:example.com',name:'Fixture Firm',source:'sourced_company_directory',website:'https://example.com/',directory_source_url:'https://example.com/',contact_source_urls:{website:'https://example.com/',email:'https://example.com/'},phone:null,email:'info@example.com',contact_status:'partial',professional_qualification_status:'review_required',availability_status:'not_confirmed',contact_delivery_status:'not_verified',directory_review_status:'curated_identity_metadata_reconciled',fec_link_status:'not_established_by_directory',qualification_profile:{status:'documented',specialties:['survey_research'],evidence:[{...c}]}};
 return {ok:true,source:'sourced_company_directory',mode:'canonical_consultant_directory',total:1,unfiltered_total:1,limit:25,offset:0,has_more:false,held_profiles:0,summary:{total:1,phone:0,email:1,both:0,at_least_one:1,neither:0,website:1,partial:1},results:[row],professional_qualification_verified:false,availability_verified:false,contact_delivery_verified:false,ranked:false,qualification_summary:{schema:'cm3-reviewed-qualification-evidence-v1',status:'available',documented_profiles:1,unreviewed_profiles:0,published_claims:1,expired_claims:0,specialties:Object.entries(SPECIALTIES).map(([key,label])=>({key,label,count:key==='survey_research'?1:0})),professional_quality_ranked:false,qualification_certification:false}};
}
test('one existing authenticated directory GET, optional filter parameters only, strict response',async()=>{
 let calls=0;const api={get:async(url,options)=>{calls++;assert.equal(url,'/consultants/directory');assert.equal(options.skipWorkspaceInjection,true);assert(!('specialty'in options.params));return {data:fixture()};}};
 const d=await readQualifiedDirectory(api,params);assert.equal(calls,1);assert.equal(d.qualification_summary.documented_profiles,1);
});
test('valid filtered page retained; all counts global',()=>{
 const d=fixture();assert.equal(validateQualificationLayer(d,{...params,specialty:'survey_research',evidence:'documented'}),d);
 assert.throws(()=>validateQualificationLayer(d,{...params,specialty:'creative_production'}));
});
test('missing old layer distinct from no reviewed claims; never fabricate evidence',()=>{
 const d=fixture();delete d.qualification_summary;delete d.results[0].qualification_profile;
 assert.equal(validateQualificationLayer(d,params).qualification_summary.status,'not_deployed');
 assert.throws(()=>validateQualificationLayer(d,{...params,evidence:'documented'}));
 const e=fixture();e.qualification_summary.status='unavailable';for(const k of ['documented_profiles','unreviewed_profiles','published_claims','expired_claims'])e.qualification_summary[k]=null;e.qualification_summary.specialties=[];e.results[0].qualification_profile={status:'unavailable',specialties:[],evidence:[]};
 assert.equal(validateQualificationLayer(e,params).qualification_summary.documented_profiles,null);
});
test('reject false certification/rank, malformed counts, unknown specialty or unsafe/mismatched evidence',()=>{
 for(const edit of [d=>d.qualification_summary.qualification_certification=true,d=>d.qualification_summary.professional_quality_ranked=true,d=>d.qualification_summary.published_claims=0,d=>d.qualification_summary.specialties[0].count=3,d=>d.results[0].qualification_profile.specialties.push('unknown'),d=>d.results[0].qualification_profile.evidence[0].source_url='javascript:alert(1)',d=>d.results[0].qualification_profile.evidence[0].source_url='https://another.example.com/',d=>d.results[0].qualification_profile.evidence[0].reviewed_on='2025-01-01',d=>d.results[0].qualification_profile.evidence.push(d.results[0].qualification_profile.evidence[0])]){
  const d=fixture();edit(d);assert.throws(()=>validateQualificationLayer(d,params),{code:'INVALID_QUALIFICATION_RESPONSE'});
 }
});
test('page displays source labels, availability distinction, facet filters, no tactical recommendation or scoring',()=>{
 const s=fs.readFileSync(new URL('../src/pages/ConsultantMarketplace.jsx',import.meta.url),'utf8');
 assert.match(s,/Source-reviewed evidence/);assert.match(s,/Firm-published claim/);assert.match(s,/Issuer-published record/);assert.match(s,/Professional evidence review pending/);assert.match(s,/qualification evidence is unavailable/i);
 assert.match(s,/Documented specialty/);assert.match(s,/evidence:e.target.value,offset:0/);assert.match(s,/not a quality ranking/);assert.match(s,/not professional certification/);
});
