export function payeeKey(cycle,name){
  const year=Number(cycle);
  if(!Number.isInteger(year)||year<1900||year>2200||year%2||typeof name!=='string'||!name.trim()||name.length>200)return null;
  return JSON.stringify([year,name]);
}
export function vendorOpportunityReference(vendor={},cycle){
  if(!vendor || typeof vendor!=='object' || Array.isArray(vendor))return null;
  if(vendor.source==='modeled_baseline')return null;
  const key=String(vendor.opportunity_record_id??'');
  if(/^[1-9]\d*$/.test(key)&&Number(key)<=2147483647)return {kind:'vendor',key};
  if(vendor.source==='fec_schedule_b'){
    const key=payeeKey(cycle,vendor.vendor_name||vendor.name);
    if(key)return {kind:'vendor_payee',key};
  }
  return null;
}
export function savedVendorTask(result){
  const task=result?.task;
  if(result?.ok===false||!task||!/^[1-9]\d*$/.test(String(task.id)))throw Error(result?.error||'The task was not confirmed as saved. Please retry.');
  return task;
}
export function vendorTaskHref(task){
  if(!/^[1-9]\d*$/.test(String(task?.id)))throw Error('Invalid saved task ID.');
  const params=new URLSearchParams({source:'vendor-network-task',task_id:String(task.id)});
  if(/^[1-9]\d*$/.test(String(task.workspace_id??'')))params.set('workspace_id',String(task.workspace_id));
  return '/command-center?'+params+'#command-execution-section';
}
export function revealVendorGraph(node){
  if(!node)return;
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'start',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
