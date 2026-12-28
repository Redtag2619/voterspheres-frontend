import {readConsultantDirectory,safeWebsite} from './consultantDirectoryRead.mjs';
const SCHEMA='cm3-reviewed-qualification-evidence-v1';
export const SPECIALTIES=Object.freeze({
 survey_research:'Survey and public opinion research',qualitative_research:'Qualitative research',research_methodology:'Research methodology',data_analysis:'Data analysis and reporting',communications:'Communications and public relations',public_affairs:'Public affairs',creative_production:'Creative and media production',digital_services:'Digital services',administration_compliance:'Administration and compliance',project_management:'Project management',direct_mail:'Direct mail and print',fundraising_administration:'Fundraising administration'
});
const int=v=>Number.isSafeInteger(v)&&v>=0;
const string=(v,n)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n&&!/[\u0000-\u001f\u007f<>]/.test(v);
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const fail=()=>{throw Object.assign(Error('Qualification response invalid'),{code:'INVALID_QUALIFICATION_RESPONSE'});};
export function validateQualificationLayer(data,params){
 const s=data.qualification_summary;
 if(s===undefined){
  if((params.specialty&&params.specialty!=='all')||(params.evidence&&params.evidence!=='all')||data.results.some(r=>r.qualification_profile!==undefined))fail();
  return {...data,qualification_summary:{status:'not_deployed',documented_profiles:null,unreviewed_profiles:null,published_claims:null,specialties:[]}};
 }
 if(s?.schema!==SCHEMA||!['available','unavailable'].includes(s.status)||s.professional_quality_ranked!==false||s.qualification_certification!==false||!Array.isArray(s.specialties))fail();
 const available=s.status==='available';
 if(available){
  if(![s.documented_profiles,s.unreviewed_profiles,s.published_claims,s.expired_claims].every(int)||s.documented_profiles+s.unreviewed_profiles!==data.unfiltered_total||s.published_claims<s.documented_profiles||s.specialties.length!==Object.keys(SPECIALTIES).length)fail();
  const keys=new Set();
  for(const x of s.specialties){
   if(!x||!Object.hasOwn(SPECIALTIES,x.key)||keys.has(x.key)||x.label!==SPECIALTIES[x.key]||!int(x.count)||x.count>s.documented_profiles)fail();keys.add(x.key);
  }
  const specialty=params.specialty??'all',evidence=params.evidence??'all';
  if(specialty!=='all'&&data.total>(s.specialties.find(x=>x.key===specialty)?.count??-1))fail();
  if(evidence==='documented'&&data.total>s.documented_profiles||evidence==='unreviewed'&&data.total>s.unreviewed_profiles)fail();
 }else if([s.documented_profiles,s.unreviewed_profiles,s.published_claims,s.expired_claims].some(v=>v!==null)||s.specialties.length||(params.specialty&&params.specialty!=='all')||(params.evidence&&params.evidence!=='all'))fail();
 let pageDocumented=0,pageClaims=0;
 const pageIds=new Set();
 const pageFacets=new Map();
 for(const r of data.results){
  const p=r.qualification_profile;
  if(!p||!Array.isArray(p.specialties)||!Array.isArray(p.evidence)||p.evidence.length>30||p.status!==(available?(p.evidence.length?'documented':'unreviewed'):'unavailable'))fail();
  if(!available&&(p.specialties.length||p.evidence.length))fail();
  const ids=new Set(),specialties=new Set(),semantic=new Set();
  let founded=false;
  for(const c of p.evidence){
   if(!c||!['service','founded_year','award','membership','credential','publication'].includes(c.kind)||!string(c.id,64)||!/^[a-f0-9]{64}$/.test(c.id)||ids.has(c.id)||pageIds.has(c.id)||
    !string(c.value,160)||!string(c.evidence_summary,400)||!string(c.source_publisher,100)||
    !['firm_published','issuer_published'].includes(c.source_kind)||!safeWebsite(c.source_url)||new URL(c.source_url).protocol!=='https:'||
    !day(c.source_observed_on)||!day(c.reviewed_on)||c.reviewed_on<c.source_observed_on)fail();
   const sourceHost=new URL(c.source_url).hostname.replace(/^www\./,''),firmHost=new URL(r.website).hostname.replace(/^www\./,'');
   if(c.source_kind==='firm_published'?sourceHost!==firmHost:sourceHost===firmHost)fail();
   if(c.kind==='service'){if(!Object.hasOwn(SPECIALTIES,c.value)||c.source_kind!=='firm_published')fail();specialties.add(c.value);}
   if(c.kind==='credential'){if(c.source_kind!=='issuer_published'||!day(c.valid_until)||c.valid_until<c.reviewed_on)fail();}
   else if(c.valid_until!==null)fail();
   if(c.kind==='founded_year'){
    if(founded||!/^\d{4}$/.test(c.value)||Number(c.value)<1800||Number(c.value)>Number(c.reviewed_on.slice(0,4)))fail();
    founded=true;
   }
   const semanticKey=JSON.stringify([c.kind,c.value.normalize('NFKC').toLowerCase()]);
   if(semantic.has(semanticKey))fail();
   semantic.add(semanticKey);ids.add(c.id);pageIds.add(c.id);
  }
  if(p.specialties.length!==specialties.size||p.specialties.some(x=>!specialties.has(x))||new Set(p.specialties).size!==p.specialties.length)fail();
  if(params.specialty&&params.specialty!=='all'&&!specialties.has(params.specialty)||params.evidence&&params.evidence!=='all'&&p.status!==params.evidence)fail();
  for(const key of specialties)pageFacets.set(key,(pageFacets.get(key)||0)+1);
  if(p.status==='documented')pageDocumented++;
  pageClaims+=p.evidence.length;
 }
 if(available&&(pageDocumented>s.documented_profiles||pageClaims>s.published_claims||data.results.length-pageDocumented>s.unreviewed_profiles||s.specialties.some(x=>(pageFacets.get(x.key)||0)>x.count)))fail();
 return data;
}
export async function readQualifiedDirectory(api,params,signal){
 if(!params||typeof params!=='object'||Array.isArray(params)||
  (params.specialty!==undefined&&(typeof params.specialty!=='string'||(params.specialty!=='all'&&!Object.hasOwn(SPECIALTIES,params.specialty))))||
  (params.evidence!==undefined&&!['all','documented','unreviewed'].includes(params.evidence)))throw Object.assign(new Error('Invalid directory request'),{code:'INVALID_DIRECTORY_REQUEST'});
 const query={...params};
 if(query.specialty==='all')delete query.specialty;
 if(query.evidence==='all')delete query.evidence;
 const data=await readConsultantDirectory(api,query,signal);
 return validateQualificationLayer(data,params);
}
