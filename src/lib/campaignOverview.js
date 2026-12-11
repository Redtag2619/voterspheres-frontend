export function campaignId(value) {
  const s=String(value??'');return /^[1-9]\d*$/.test(s)&&Number.isSafeInteger(Number(s))?s:'';
}
export function campaignLink(path,id,extra={}) {
  const q=new URLSearchParams({workspace_id:campaignId(id),...extra});return `${path}?${q}`;
}
export function safeEvidenceUrl(value) {
  try {const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
export function campaignOverviewResponse(value,id) {
  if(value?.ok!==true||String(value?.workspace?.id)!==String(id)||!value?.collections||!['tasks','signals','activity','reports'].every(k=>['available','unavailable'].includes(value.collections[k]?.status)))throw Error('The overview response does not match the selected campaign. Please refresh.');
  return value;
}
export function assertCampaignReport(report,id,workspaceId='') {
  if(!report?.id||String(report.id)!==String(id)||(workspaceId&&String(report.workspace_id??'')!==String(workspaceId)))throw Error('This report does not match the selected campaign.');
  return report;
}
export function campaignChanges(rows,days,now=Date.now()) {
  const cutoff=days==='all'?-Infinity:now-Number(days)*86400000;
  return rows.filter(r=>{const t=Date.parse(r.date);return Number.isFinite(t)&&t>=cutoff&&t<=now;});
}
// Used by the page so an older campaign/refresh can never publish over a newer selection.
export function latestCampaignRequest() {
  let epoch=0;
  return {invalidate(){epoch++;},async run(fetcher,publish,reject){const n=++epoch;try{const value=await fetcher();if(n===epoch)publish(value);}catch(error){if(n===epoch)reject(error);}}};
}
