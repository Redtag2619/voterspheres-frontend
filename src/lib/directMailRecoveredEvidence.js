export function evidenceMoney(value){
 if(typeof value!=='string')return 'Amount unavailable';
 const m=/^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value);
 if(!m)return 'Amount unavailable';
 return `${m[1]?'−':''}$${m[2].replace(/\B(?=(\d{3})+(?!\d))/g,',')}.${(m[3]||'').padEnd(2,'0')}`;
}
export function evidenceImageUrl(value){return typeof value==='string'&&/^\d{10,30}$/.test(value)?`https://docquery.fec.gov/cgi-bin/fecimg/?${value}`:null;}
export function evidenceZip(value){const text=String(value??'');return /^\d{9}$/.test(text)?`${text.slice(0,5)}-${text.slice(5)}`:text;}
export function evidenceForDirectoryRow(row){
 const e=row?.recovered_fec_evidence;
 if(row?.directory_id!=='web:thepivot.com'||e?.directory_id!==row.directory_id||e.status!=='limited_recovered_snapshot'||!Array.isArray(e.payments)||e.payments.length!==3)return null;
 const ids=new Set();
 for(const p of e.payments){
  if(p.committee_id!=='C00648493'||p.candidate?.cycle!==2026||p.candidate?.fec_id!=='H8IL06139'||!['2026-02-17','2026-03-04','2026-03-23'].includes(p.date)||typeof p.sub_id!=='string'||!/^\d+$/.test(p.sub_id)||ids.has(p.sub_id)||evidenceMoney(p.amount)==='Amount unavailable')return null;
  ids.add(p.sub_id);
 }
 if(new Set(e.payments.map(p=>p.date)).size!==3)return null;
 return e;
}
