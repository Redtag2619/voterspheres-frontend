export function directoryProfileType(row){
 const review={type:'review',label:'Profile type needs review',committeeId:null,registrationUrl:null};
 if(row?.source!=='sourced_company_directory')return review;
 let metadata;
 try{metadata=typeof row.notes==='string'?JSON.parse(row.notes):row.notes;}catch{return review;}
 if(!metadata||typeof metadata!=='object'||Array.isArray(metadata))return review;
 const canonical=metadata.directory_profile;
 if(typeof canonical!=='string'||row.external_id!=null&&canonical!==row.external_id)return review;
 if(metadata.entity_type==='website_identified_organization'){
  try{const u=new URL(row.website),src=new URL(metadata.identity_source_url);const host=u=>u.hostname.toLowerCase().replace(/^www\./,'');
   if(!['http:','https:'].includes(u.protocol)||!['http:','https:'].includes(src.protocol)||u.username||u.password||src.username||src.password||host(u)!==host(src)||canonical!==`directory:organization:${host(u)}`||metadata.identity_basis!=='official_organization_website'||metadata.identity_source_url!==metadata.source_url||metadata.committee_id||row.category!=='Political organization')return review;
   return {type:'website_identified_organization',label:'Political organization · website identified',committeeId:null,registrationUrl:null};
  }catch{return review;}
 }
 if(metadata.entity_type==='political_committee'){
  const id=metadata.committee_id;
  if(typeof id!=='string'||!/^C\d{8}$/.test(id)||metadata.identity_source_url!==`https://www.fec.gov/data/committee/${id}/`||canonical!==`directory:fec:${id}`||row.category!=='Political organization')return review;
  return {type:'political_committee',label:'Political organization profile',committeeId:id,registrationUrl:metadata.identity_source_url};
 }
 if(metadata.entity_type&&metadata.entity_type!=='business'||row.category==='Political organization'||metadata.committee_id||metadata.identity_source_url)return review;
 // Existing sourced business profiles have domain-based canonical identifiers.
 try{const u=new URL(row.website);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||canonical!==`directory:web:${u.hostname.toLowerCase().replace(/^www\./,'')}`)return review;}catch{return review;}
 return {type:'business',label:'Sourced business profile',committeeId:null,registrationUrl:null};
}
