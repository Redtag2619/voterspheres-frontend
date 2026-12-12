export const stages=['lead','prospect','qualified','proposal','won','lost'];
export function opportunityCreateUrl(kind,key) {
  if(!['candidate','consultant','vendor','directory'].includes(kind))return null;
  const value=String(key??'');
  if(kind==='directory'?!/^web:[a-z0-9.-]+$/.test(value):!/^[1-9]\d{0,9}$/.test(value)||Number(value)>2147483647)return null;
  return '/revenue-pipeline/opportunities/new?'+new URLSearchParams({kind,key:value});
}
export function safeEvidenceUrl(value) {
  if(typeof value!=='string')return null;
  if(value.startsWith('/')&&!value.startsWith('//')&&!value.includes('\\')&&!/[\r\n]/.test(value))return value;
  try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
export const displayValue=value=>value===null||value===undefined||value===''?'Not reported':typeof value==='object'?JSON.stringify(value,null,2):String(value);
export const draftFrom=row=>({title:row.title||'',stage:row.stage||'lead',owner_user_id:String(row.owner_user_id||''),notes:row.notes||'',next_step:row.next_step||''});
export function opportunityTaskUrl(task) {
  // Reuse Command Center's existing exact workspace/task view. Firmwide tasks use its normal view.
  return task.workspace_id?'/command-center?'+new URLSearchParams({source:'campaign-overview',workspace_id:String(task.workspace_id),task_id:String(task.id)}):'/command-center';
}
