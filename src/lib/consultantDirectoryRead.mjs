export const PAGE_SIZE=25;
export function safeWebsite(value){
 if(typeof value!=='string'||value.trim()!==value||/[\x00-\x20\x7f]/.test(value))return null;
 try{
  const u=new URL(value),h=u.hostname.toLowerCase();
  // Directory URLs are public web links, never local addresses or credentials.
  // String checks are not a DNS reachability or network security guarantee.
  if(!['https:','http:'].includes(u.protocol)||!h.includes('.')||u.username||u.password||u.port||
   /^\d+(?:\.\d+){3}$/.test(h)||h.includes(':')||h.endsWith('.')||
   /\.(local|localhost|internal|test|invalid|example|onion|lan|home|corp|private)$/.test(h))return null;
  return u.href;
 }catch{return null;}
}
const count=v=>Number.isSafeInteger(v)&&v>=0;
const present=v=>typeof v==='string'&&v.trim().length>0;
const host=v=>new URL(v).hostname.replace(/^www\./,'');
const invalid=()=>Object.assign(new Error('Invalid directory response'),{code:'INVALID_DIRECTORY_RESPONSE'});
export function validateDirectory(data,params){
 const s=data?.summary,rows=data?.results;
 if(!data||data._demo||data.ok!==true||data.mode!=='canonical_consultant_directory'||data.source!=='sourced_company_directory'||
  ['professional_qualification_verified','availability_verified','contact_delivery_verified','ranked'].some(k=>data[k]!==false)||
  !Array.isArray(rows)||![data.total,data.unfiltered_total,data.offset,data.limit,data.held_profiles].every(count)||
  data.limit!==params.limit||data.offset!==params.offset||data.total>data.unfiltered_total||
  rows.length!==Math.min(data.limit,Math.max(0,data.total-data.offset))||data.has_more!==(data.offset+rows.length<data.total)||
  !s||!['total','phone','email','both','at_least_one','neither','website','partial'].every(k=>count(s[k]))||
  s.total!==data.unfiltered_total||s.website!==s.total||s.phone>s.total||s.email>s.total||s.both>Math.min(s.phone,s.email)||s.at_least_one!==s.phone+s.email-s.both||
  s.neither+s.at_least_one!==s.total||s.partial!==s.at_least_one-s.both||
  (params.contact==='complete'&&data.total>s.both)||(params.contact==='partial'&&data.total>s.partial)||(params.contact==='missing'&&data.total>s.neither))throw invalid();
 const seen=new Set();
 for(const r of rows){
  if(!r||!present(r.name)||!present(r.directory_key)||!r.directory_key.startsWith('directory:web:')||seen.has(r.directory_key)||
   r.source!=='sourced_company_directory'||!safeWebsite(r.website)||r.directory_key!=='directory:web:'+host(r.website)||!safeWebsite(r.directory_source_url)||!safeWebsite(r.contact_source_urls?.website)||
   ![r.phone,r.email].every(v=>v===null||present(v))||
   (r.phone&&!safeWebsite(r.contact_source_urls?.phone))||(r.email&&!safeWebsite(r.contact_source_urls?.email))||
   r.contact_status!==(r.phone&&r.email?'complete':r.phone||r.email?'partial':'missing')||
   (params.contact!=='all'&&r.contact_status!==params.contact)||
   r.professional_qualification_status!=='review_required'||r.availability_status!=='not_confirmed'||r.contact_delivery_status!=='not_verified'||
   r.directory_review_status!=='curated_identity_metadata_reconciled'||r.fec_link_status!=='not_established_by_directory')throw invalid();
  seen.add(r.directory_key);
 }
 return data;
}
export async function readConsultantDirectory(api,params,signal){
 const keys=['q','contact','limit','offset','specialty','evidence'];
 if(!params||typeof params!=='object'||Array.isArray(params)||Object.keys(params).some(k=>!keys.includes(k))||
  typeof params.q!=='string'||params.q.length>120||!['all','complete','partial','missing'].includes(params.contact)||
  !Number.isInteger(params.limit)||params.limit<1||params.limit>100||!Number.isInteger(params.offset)||params.offset<0||params.offset>10000){
  throw Object.assign(new Error('Invalid directory request'),{code:'INVALID_DIRECTORY_REQUEST'});
 }
 const {data}=await api.get('/consultants/directory',{params,signal,timeout:25000,skipWorkspaceInjection:true});
 return validateDirectory(data,params);
}
export function directoryError(error){
 const status=error?.response?.status;
 if(status===401||status===403)return 'Your session or access does not permit this directory. Sign in again or contact support.';
 if(status===404)return 'The curated directory endpoint is not deployed yet. Please contact support.';
 if(error?.code==='INVALID_DIRECTORY_RESPONSE'||error?.code==='INVALID_QUALIFICATION_RESPONSE')return 'The directory response did not pass validation. No unvalidated profiles are displayed.';
 if(error?.code==='INVALID_DIRECTORY_REQUEST'||status===400)return 'These directory filters are invalid. Clear or adjust the filters and try again.';
 return 'The curated directory could not be loaded. Please retry shortly.';
}
export function safeContactHref(type,value){
 if(typeof value!=='string')return null;
 if(type==='email'&&/^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value))return 'mailto:'+encodeURIComponent(value).replace('%40','@');
 if(type==='phone'&&/^\+?[\d(). -]{7,24}$/.test(value)){
  const digits=value.replace(/\D/g,'');
  if(digits.length>=7&&digits.length<=15&&!/^(\d)\1+$/.test(digits))return 'tel:'+value.replace(/[^\d+]/g,'');
 }
 return null;
}
