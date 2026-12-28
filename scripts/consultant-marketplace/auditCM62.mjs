import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {marketplaceOpportunityVendorId} from '../../src/lib/consultantMarketplacePresentation.mjs';

const PINS={
  "services/consultantDirectory/prior.mjs": "85067ac2e51a2163b23847f1868974a285b0a66fba01cd03207c950c198b5383",
  "services/consultantDirectory/canonical.mjs": "0b6aa1b04d1842dd3d188ee5cd6b824e7ca6f70e0c2207031541994061d8ba36",
  "scripts/contact-enrichment/coverage5b.mjs": "8e584a1ad30a4dcbc67054cc04a9973c64d7ac22227841479b89cbd4436648dd",
  "services/opportunityWorkflow.js": "35d216de24c37bd2c25e26ce53bfa730d8f47c4420eef6e79db6bce415eabf7f",
  "services/opportunityWorkflow.service.js": "fb698c3950628a1206c6bd6e8e238e32008c9d9c0b1b79f782f75df88d90565a",
  "routes/opportunityWorkflow.routes.js": "1bc8564d6139f719347df69d0c0e4d41e987478e1a82dfb6b1d6841b1efeddf3",
  "routes/revenuePipeline.routes.js": "110dd59081fd45646f0ba43e547a36899d1d25b4496cc31459fb3da62d02e39a"
};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const normalize=bytes=>bytes.toString('utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const fail=code=>{throw Object.assign(new Error(code),{code});};
async function audit(backend){
 const root=path.resolve(backend);
 const verify=()=>{
  for(const [file,expected] of Object.entries(PINS)){
   if(sha(normalize(fs.readFileSync(path.join(root,file))))!==expected)fail('CM62_BACKEND_SOURCE_PIN_CHANGED');
  }
 };
 verify();
 const module=file=>import(pathToFileURL(path.join(root,file)).href);
 const [{loadPrior},{buildCanonicalDirectory},{reference}]=await Promise.all([
  module('services/consultantDirectory/prior.mjs'),module('services/consultantDirectory/canonical.mjs'),module('services/opportunityWorkflow.js')
 ]);
 const {prior,deps}=await loadPrior(root);
 // Synthetic IDs are assigned to the real pinned seed inventory. No live DB.
 const rows=deps.items.map(({profile:p},i)=>({
  id:i+3,external_id:p.external_id,source:deps.config.source,name:p.name,vendor_name:p.name,website:p.website,
  phone:p.phone??null,email:p.email??null,category:p.category??'Political services',
  notes_text:JSON.stringify({directory_profile:p.external_id,source_url:p.source_url,field_sources:p.field_sources,contact_delivery_verified:false,fec_identity_status:'not_linked',entity_type:p.entity_type,committee_id:p.committee_id,identity_basis:p.identity_basis,identity_source_url:p.identity_source_url,contact_purpose:p.contact_purpose}),updated:'fixture',version:'1'
 }));
 const byKey=new Map(rows.map(r=>[r.external_id,r]));
 const directory=buildCanonicalDirectory(prior,deps,rows);
 assert.equal(directory.cards.length,305);
 assert.equal(directory.held.length,0);
 const refs=new Set();
 for(const row of directory.cards){
  const key=marketplaceOpportunityVendorId(row);
  assert.equal(key,String(byKey.get(row.directory_key).id));
  const ref=reference({kind:'vendor',key});
  assert.deepEqual(ref,{kind:'vendor',key});
  assert(!refs.has(ref.key));refs.add(ref.key);
 }
 // Unsupported ID shapes and changed source identity must not create links.
 const sample=directory.cards[0];
 for(const patch of [{vendor_id:'invalid'},{vendor_id:'2147483648'},{vendor_id:null},{source:'modeled_baseline'},{_demo:true},{directory_review_status:'held'},{directory_key:'directory:web:wrong.example.com'}])assert.equal(marketplaceOpportunityVendorId({...sample,...patch}),null);
 verify();
 return {phase:'CM.6.2',build:'CM62-MARKETPLACE-EXPERIENCE-1',ok:true,status:'offline_marketplace_opportunity_reference_verified',source_modules_pinned:true,source_reference_type:'vendor',canonical_fixture_firms:305,eligible_fixture_opportunity_references:refs.size,duplicate_references:0,fixture_ids_not_live:true,live_database_connections:0,database_writes:0,source_network_requests:0,opportunities_created:0,application_files_changed:0,authorization_to_deploy:false};
}
try{
 const args=process.argv.slice(2);
 if(args.length!==1||!args[0].startsWith('--backend=')||!args[0].slice(10))fail('USAGE_BACKEND_PATH_REQUIRED');
 console.log(JSON.stringify(await audit(args[0].slice(10)),null,2));
}catch(e){
 console.log(JSON.stringify({phase:'CM.6.2',ok:false,status:'cm62_offline_audit_failed',code:e.code||'CM62_AUDIT_FAILED',authorization_to_deploy:false},null,2));
 process.exitCode=1;
}
