const text=value=>typeof value==='string'?value.trim():'';
export const reportedConsultantName=row=>text(row?.name)||text(row?.firm_name)||text(row?.consultant_name)||'';
// A presentation key only, never an identity or payment deduplication key.
export const consultantNameKey=value=>text(value).normalize('NFKC').toLocaleLowerCase('en-US').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
export function groupConsultantNames(rows=[]){
 const groups=new Map();
 rows.forEach((row,index)=>{
  const name=reportedConsultantName(row),normalized=consultantNameKey(name);
  const key=normalized?'name:'+normalized:'unnamed:'+index;
  if(!groups.has(key))groups.set(key,{key,name:name||'Consultant name not reported',members:[],name_variants:[]});
  const group=groups.get(key);group.members.push(row);if(name&&!group.name_variants.includes(name))group.name_variants.push(name);
 });
 return [...groups.values()];
}
