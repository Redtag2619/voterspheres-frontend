export function vendorEvidenceContext(name='',cycle=''){
 return {name:String(name??'').trim(),cycle:String(cycle??'').trim()||'2026'};
}
