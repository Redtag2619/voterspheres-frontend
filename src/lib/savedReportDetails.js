const positive=value=>/^[1-9]\d*$/.test(String(value??''))&&Number.isSafeInteger(Number(value))?String(value):null;
const text=value=>typeof value==='string'?value:'';
export function savedReportReference(node){
 if(node?.type!=='report')return null;
 const id=positive(String(node.id||'').replace(/^report-/,''));if(!id)return null;
 const raw=node.raw||node,meta=raw.meta??raw.metadata??{};
 const rawWorkspace=meta.workspace_id??raw.workspace_id;
 const workspace=rawWorkspace==null||rawWorkspace===''?null:positive(rawWorkspace);
 if(rawWorkspace!=null&&rawWorkspace!==''&&!workspace)return null;
 return {id,workspace};
}
export function savedReportHref(ref){const p=new URLSearchParams({report_id:ref.id});if(ref.workspace)p.set('workspace_id',ref.workspace);return '/intelligence-reports?'+p;}
export function validateSavedReport(payload,ref,firmId){
 const report=payload?.report;
 if(payload?.ok===false||!report||typeof report!=='object'||!positive(firmId)||positive(report.id)!==ref.id||positive(report.firm_id)!==positive(firmId))throw Error('This saved report is unavailable for the current account.');
 if(ref.workspace&&positive(report.workspace_id)!==ref.workspace)throw Error('This saved report does not match the selected campaign workspace.');
 return report;
}
export function savedReportPresentation(report){
 const sections=report.sections&&typeof report.sections==='object'&&!Array.isArray(report.sections)?report.sections:{};
 const blocks=Array.isArray(sections.blocks)?sections.blocks.filter(b=>b&&typeof b==='object'&&Array.isArray(b.records)):[];
 const counts=blocks.map(b=>({title:text(b.title)||text(b.key)||'Evidence block',included:b.records.length,loaded:Number.isSafeInteger(b.loaded_scoped_count)&&b.loaded_scoped_count>=0?b.loaded_scoped_count:null}));
 const fields={open_tasks:'Open tasks',signals:'Signals',pressure_score:'Pressure score (source scale)',amount:'Amount (source units)',receipts:'Receipts (source units)',cash_on_hand:'Cash on hand (source units)',total_spend:'Spend (source units)',transaction_count:'Transaction count (as saved)'};
 const figures=[];
 for(const b of blocks)for(const row of b.records){if(!row||typeof row!=='object')continue;for(const [key,label]of Object.entries(fields)){const v=row[key];if((typeof v==='number'&&Number.isFinite(v))||(typeof v==='string'&&/^-?\d+(?:\.\d+)?$/.test(v.trim()))){figures.push({block:text(b.title)||'Evidence block',record:text(row.title)||text(row.name)||text(row.contact_name)||'Source record',label,value:String(v)});}}}
 return {summary:text(report.executive_summary)||text(sections.executive_summary)||text(sections.focus),body:text(report.report_body),counts,figures:figures.slice(0,12),figuresTruncated:figures.length>12,limitations:Array.isArray(sections.limitations)?sections.limitations.filter(x=>typeof x==='string'):[],createdAt:report.created_at||null};
}
