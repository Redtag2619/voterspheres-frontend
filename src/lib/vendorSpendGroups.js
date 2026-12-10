export function normalizeSpendGroup(category = "", services = "") {
  const value = `${category} ${services}`.toLowerCase();

  if (/(mail|print|postage|postcard|letter|mailer)/.test(value)) return "Mail";
  if (/(digital|data|software|text|sms|email|crm|website)/.test(value)) return "Digital";
  if (/(media|advertising|tv|radio|broadcast|ad buy|placement)/.test(value)) return "Media";
  if (/(compliance|legal|treasurer|accounting|finance)/.test(value)) return "Compliance";
  if (/(consult|strategy|poll|survey|research|field|canvass)/.test(value)) return "Consulting";
  if (/(event|venue|travel|lodging|hotel|catering)/.test(value)) return "Events";

  return "Consulting";
}

export const SPEND_GROUPS=['Mail','Digital','Media','Compliance','Consulting','Events'];
export function spendGroupRows(rows=[],group='All'){
 if(group!=='All'&&!SPEND_GROUPS.includes(group))throw Error('Invalid spend group');
 return rows.filter(r=>group==='All'||normalizeSpendGroup(r.category,r.services||r.description)===group);
}
export function spendGroupDetails({group='All',fecRows=[],operationalRows=[],modeledRows=[]}={}){
 return {group,
  imported:spendGroupRows(fecRows,group).filter(r=>r.source!=='modeled_baseline'),
  operational:spendGroupRows(operationalRows,group).filter(r=>r.source!=='modeled_baseline'),
  modeled:spendGroupRows(modeledRows,group).filter(r=>r.source==='modeled_baseline')};
}
export function committeeReferences(value){
 if(value===null||value===undefined||value==='')return 'Not provided by this loaded record';
 if(Array.isArray(value))return value.map(v=>typeof v==='object'&&v!==null?JSON.stringify(v):String(v)).join('; ')||'Not provided by this loaded record';
 return typeof value==='object'?JSON.stringify(value):String(value);
}
export function spendImageUrl(value){return typeof value==='string'&&/^\d{10,30}$/.test(value)?'https://docquery.fec.gov/cgi-bin/fecimg/?'+value:null;}
