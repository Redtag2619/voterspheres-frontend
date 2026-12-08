const text = value => String(value ?? '').trim();
const folded = value => text(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const EMPTY_CONSULTANT_FILTERS = {search:'',state:'',category:'',contact:''};
export function consultantIdentity(row={}) {
 const id=row.id ?? row.consultant_id ?? row.source_id;
 return id===undefined||id===null||text(id)===''?null:String(id);
}
function field(row,key) {
 if(key==='contact')return text(row.contact_status)||'Not reported';
 return text(row[key])||'Not reported';
}
export function consultantFilterOptions(rows=[]) {
 return Object.fromEntries(['state','category','contact'].map(key=>{
  const values=new Map(key==='category' ? [['direct mail','Direct Mail']] : []);
  for(const row of rows){const value=field(row,key);if(!values.has(folded(value)))values.set(folded(value),value);}
  return [key,[...values.values()].sort((a,b)=>a.localeCompare(b))];
 }));
}
export function hasConsultantFilters(filters={}) {
 return Object.values({...EMPTY_CONSULTANT_FILTERS,...filters}).some(value=>text(value));
}
export function filterConsultants(rows=[],filters={}) {
 const words=folded(filters.search).split(/\s+/).filter(Boolean);
 return rows.filter(row=>{
  const names=folded([row.name,row.firm_name,row.consultant_name,row.fec_vendor_name].filter(Boolean).join(' '));
  return words.every(word=>names.includes(word))&&['state','category','contact'].every(key=>!text(filters[key])||folded(field(row,key))===folded(filters[key]));
 });
}
export function filterConsultantPanel(rows=[],consultants=[],active=false) {
 if(!active)return rows;
 const ids=new Set(consultants.map(consultantIdentity).filter(Boolean));
 // A matching firm name alone never establishes consultant identity.
 return rows.filter(row=>row.consultant_id!==undefined&&row.consultant_id!==null&&ids.has(String(row.consultant_id)));
}
