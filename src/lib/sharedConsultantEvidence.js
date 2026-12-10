export function committeeReference(entity){
 for(const value of [entity?.committee_id,entity?.principal_committee_id,entity?.principal_campaign_committee_id])if(typeof value==='string'&&/^C\d{8}$/.test(value.trim().toUpperCase()))return value.trim().toUpperCase();
 return '';
}
export function initialEvidenceScope({kind,entityName='',committeeId='',cycle=''}={}){
 const period=/^\d{4}$/.test(String(cycle))?String(cycle):'';
 if(/^C\d{8}$/.test(committeeId))return {mode:'committee',committee:committeeId,firm:'',payee:'',cycle:period};
 if(['vendor','consultant'].includes(kind)&&entityName.trim().length>=3)return {mode:'payee',payee:entityName.trim(),firm:'',committee:'',cycle:period};
 return {mode:'directory',firm:'',payee:'',committee:'',cycle:period};
}
export function evidenceResponse(value,scope,page){
 if(value?.ok!==true||value.identity_status!=='unresolved'||value.candidate_relationship_status!=='not_verified'||!Array.isArray(value.records)||value.records.length>10||value.page!==page||!value.scope||!['available','period_not_in_snapshot'].includes(value.scope_status)||!Number.isSafeInteger(value.total_provider_versions)||value.total_provider_versions<0||typeof value.has_more!=='boolean'||typeof value.snapshot_sha256!=='string')throw Error('Invalid evidence response');
 for(const key of ['mode','firm','committee','payee'])if(String(value.scope[key]||'')!==String(scope[key]||''))throw Error('Evidence scope changed');
 if(String(value.scope.cycle??'')!==String(scope.cycle||''))throw Error('Evidence cycle changed');
 if(new Set(value.records.map(r=>r.version_id)).size!==value.records.length||value.records.some(r=>typeof r.version_id!=='string'||!r.fields||!Array.isArray(r.directory_associations)))throw Error('Invalid evidence records');
 if(value.records.some(r=>scope.mode==='committee'&&r.fields.committee_id!==scope.committee||scope.mode==='directory'&&!r.directory_ids?.includes(scope.firm)||scope.cycle&&String(r.provider_record_key?.[0])!==String(scope.cycle)))throw Error('Record outside evidence scope');
 return value;
}
export function filingImageLink(value){return typeof value==='string'&&/^\d{10,30}$/.test(value)?'https://docquery.fec.gov/cgi-bin/fecimg/?'+value:null;}
