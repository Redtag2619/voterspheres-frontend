import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {readQualifiedDirectory, SPECIALTIES} from '../../src/lib/consultantQualificationRead.mjs';

const BASELINE_DATE='2026-12-28';
const BASELINE_SHA='1a83652a39ee3aa5784f718d690b181e77f3e0e6298f179271dddc05b6d00b66';
const MODULE_PINS=Object.freeze({
  "services/consultantDirectory/prior.mjs": "85067ac2e51a2163b23847f1868974a285b0a66fba01cd03207c950c198b5383",
  "services/consultantDirectory/service.mjs": "e80628ed615df75bcd01975ca13b5d3ce0601167f1dbc1342e890e17dff3a8f3",
  "services/consultantDirectory/qualifications.mjs": "8778acd2945047c0354285c715279a505f227f9526bc1c676c362ef435364d8b",
  "services/consultantDirectory/canonical.mjs": "0b6aa1b04d1842dd3d188ee5cd6b824e7ca6f70e0c2207031541994061d8ba36",
  "services/vendorReadBudget.js": "caef9944739aeb8685142b1e78706a4074ff7b13af43a97dd6f85bf251f1e5e8",
  "scripts/contact-enrichment/coverage5b.mjs": "8e584a1ad30a4dcbc67054cc04a9973c64d7ac22227841479b89cbd4436648dd"
});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const normalized=bytes=>bytes.toString('utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const base={q:'',contact:'all',specialty:'all',evidence:'all',limit:25,offset:0};
const fail=(code)=>{throw Object.assign(new Error(code),{code});};

async function audit(backend){
 const root=path.resolve(backend);
 const module=relative=>import(pathToFileURL(path.join(root,relative)).href);
 const manifestPath=path.join(root,'data/consultantQualifications.json');
 const verifyModules=()=>{
  for(const [relative,expected] of Object.entries(MODULE_PINS)){
   const bytes=fs.readFileSync(path.join(root,relative));
   if(sha(normalized(bytes))!==expected)fail('CM54_MODULE_PIN_MISMATCH');
  }
 };
 verifyModules();
 const manifestBytes=fs.readFileSync(manifestPath);
 const manifest=JSON.parse(normalized(manifestBytes));
 if(manifest.content_sha256!==BASELINE_SHA || manifest.records?.length!==736)fail('CM54_BASELINE_MISMATCH');
 const [{loadPrior,SQL},{createDirectoryReader},{identityIndex,validateManifest,SPECIALTIES:serverSpecialties}]=await Promise.all([
   module('services/consultantDirectory/prior.mjs'),module('services/consultantDirectory/service.mjs'),module('services/consultantDirectory/qualifications.mjs')
 ]);
 const {prior,deps}=await loadPrior(root);
 const index=identityIndex(prior,deps);
 const layer=validateManifest(manifest,index,prior,BASELINE_DATE);
 assert.equal(index.size,305);
 assert.equal(layer.records.length,736);
 assert.equal(layer.expired,0);
 assert.deepEqual(SPECIALTIES,serverSpecialties);
 const inventory=deps.items.map(({profile:p},i)=>({
  id:i+3,external_id:p.external_id,source:deps.config.source,name:p.name,vendor_name:p.name,website:p.website,phone:p.phone??null,email:p.email??null,category:p.category??'Political services',
  notes_text:JSON.stringify({directory_profile:p.external_id,source_url:p.source_url,field_sources:p.field_sources,contact_delivery_verified:false,fec_identity_status:'not_linked',entity_type:p.entity_type,committee_id:p.committee_id,identity_basis:p.identity_basis,identity_source_url:p.identity_source_url,contact_purpose:p.contact_purpose}),updated:'fixture',version:'1'
 }));
 const catalog=['id','external_id','source','vendor_name','name','website','email','phone','category','notes','updated_at'].map(column_name=>({table_name:'vendors',column_name,data_type:'text',relkind:'r',relrowsecurity:false,relforcerowsecurity:false,inherited:false}));
 let calls=0, mockTransactions=0;
 const get=({records=layer,rows=inventory}={})=>{
  const reader=createDirectoryReader({load:async()=>({prior,deps}),loadQualifications:()=>records});
  const pool={connect:async()=>{
   mockTransactions++;
   let begun=false;
   return {query:async sql=>{
    if(sql==='BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'){assert(!begun);begun=true;return{rows:[]};}
    assert(begun);
    if(sql===SQL.readonly)return{rows:[{transaction_read_only:'on'}]};
    if(sql===SQL.catalog)return{rows:catalog};
    if(sql===prior.SQL.inventory)return{rows};
    assert.match(sql,/^(SET LOCAL [^;]+|COMMIT|ROLLBACK)$/);
    return{rows:[]};
   },release:()=>{}};
  }};
  const api={get:async(url,options)=>{
   calls++;
   assert.equal(url,'/consultants/directory');
   assert.equal(options.skipWorkspaceInjection,true);
   assert.equal(options.timeout,25000);
   assert(!('workspace_id'in options.params));
   const params=Object.fromEntries(Object.entries(options.params).map(([k,v])=>[k,String(v)]));
   return{data:await reader(pool,params)};
  }};
  return overrides=>readQualifiedDirectory(api,{...base,...overrides});
 };
 const read=get(),first=await read();
 assert.equal(first.unfiltered_total,305);
 assert.equal(first.held_profiles,0);
 assert.equal(first.qualification_summary.documented_profiles,300);
 assert.equal(first.qualification_summary.unreviewed_profiles,5);
 assert.equal(first.qualification_summary.published_claims,736);
 const all=[];for(let offset=0;offset<305;offset+=25){const d=offset===0?first:await read({offset});all.push(...d.results);assert.deepEqual(d.qualification_summary,first.qualification_summary);}
 assert.equal(all.length,305);
 assert.equal(new Set(all.map(r=>r.directory_key)).size,305);
 assert.equal(all.reduce((n,r)=>n+r.qualification_profile.evidence.length,0),736);
 assert.equal(all.filter(r=>r.qualification_profile.status==='documented').length,300);
 for(const {key,count} of first.qualification_summary.specialties){
  const d=await read({specialty:key});
  assert.equal(d.total,count);
  assert.equal(d.total,all.filter(r=>r.qualification_profile.specialties.includes(key)).length);
 }
 for(const [contact,n] of [['complete',first.summary.both],['partial',first.summary.partial],['missing',first.summary.neither]])assert.equal((await read({contact})).total,n);
 for(const [evidence,n] of [['documented',300],['unreviewed',5]])assert.equal((await read({evidence})).total,n);
 const q=all[0].name;
 assert((await read({q})).results.some(r=>r.name===q));
 assert.equal((await read({q:'zzzz-no-cm61-fixture-match'})).total,0);
 const intersection=await read({specialty:'digital_services',contact:'complete',evidence:'documented'});
 assert.equal(intersection.total,all.filter(r=>r.contact_status==='complete'&&r.qualification_profile.specialties.includes('digital_services')).length);
 assert.equal((await read({offset:325})).results.length,0);
 const unavailable=get({records:{status:'unavailable',records:[],expired:null}});
 const u=await unavailable({});
 assert.equal(u.qualification_summary.status,'unavailable');
 assert.equal(u.unfiltered_total,305);
 await assert.rejects(()=>unavailable({specialty:'data_analysis'}),{code:'QUALIFICATION_LAYER_UNAVAILABLE'});
 const held=structuredClone(inventory);
 const key=all[0].directory_key;
 held.find(row=>row.external_id===key).website='https://different.example.com/';
 const h=await get({rows:held})({q});
 assert.equal(h.unfiltered_total,304);
 assert.equal(h.held_profiles,1);
 assert(h.results.every(r=>r.directory_key!==key));
 assert.equal(sha(fs.readFileSync(manifestPath)),sha(manifestBytes));
 verifyModules();
 return {phase:'CM.6.1',build:'CM61-MARKETPLACE-INTEGRATION-1',ok:true,status:'offline_cm54_frontend_contract_verified',source_modules_pinned:true,manifest_unchanged:true,fixture_as_of_utc:BASELINE_DATE,manifest_content_sha256:BASELINE_SHA,canonical_firms:305,documented_firms:300,undocumented_firms:5,active_claims:736,specialties:Object.keys(SPECIALTIES).length,frontend_reads:calls,mock_read_transactions:mockTransactions,paginated_firms_checked:all.length,live_database_connections:0,source_network_requests:0,application_files_changed:0,authorization_to_deploy:false};
}
try{
 const args=process.argv.slice(2);
 if(args.length!==1||!args[0].startsWith('--backend=')||!args[0].slice(10))fail('USAGE_BACKEND_PATH_REQUIRED');
 console.log(JSON.stringify(await audit(args[0].slice(10)),null,2));
}catch(error){
 console.log(JSON.stringify({ok:false,status:'offline_cm54_frontend_contract_failed',code:error?.code||'CM61_AUDIT_FAILED',authorization_to_deploy:false},null,2));
 process.exitCode=1;
}
