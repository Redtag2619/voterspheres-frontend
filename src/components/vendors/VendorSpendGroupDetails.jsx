import VendorOpportunityAction from "./VendorOpportunityAction.jsx";
import {useState} from 'react';
import {committeeReferences,spendImageUrl} from '../../lib/vendorSpendGroups.js';
import SharedConsultantEvidencePanel from '../consultants/SharedConsultantEvidencePanel.jsx';
function GroupTaskAction({onCreate,action}){
 const [pending,setPending]=useState(false),[error,setError]=useState('');
 async function create(){
  if(pending)return;setPending(true);setError('');
  try{const result=await onCreate?.(action);if(!result?.ok)throw Error(result?.error||'Task creation was not confirmed. Please retry.');}
  catch(e){setError(e.message||'Unable to create task.');}finally{setPending(false);}
 }
 return <div><button type="button" className="vs-button" disabled={pending} onClick={create}>{pending?'Creating task...':'Create review task'}</button>{error?<p role="alert">{error}</p>:null}</div>;
}
const nameOf=r=>r.vendor_name||r.name||'Vendor name not reported';
function Records({rows,label,cycle,imported=false,modeled=false,onInspectVendor,onCreateCommandTask}){
 const [limit,setLimit]=useState(10);
 return <div style={{display:'grid',gap:12,minWidth:0}}>
  <h4 style={{margin:0}}>{label} ({rows.length} loaded rows)</h4>
  {!rows.length?<p>No loaded records in this source match the selected group. This is not a zero-spending claim.</p>:rows.slice(0,limit).map((r,index)=>{
   const name=nameOf(r),url=spendImageUrl(r.image_number||r.fec_image_number),actionCycle=r.opportunity_cycle||cycle;
   const actionVendor=modeled?{...r,source:"modeled_baseline"}:imported?{...r,source:"fec_schedule_b"}:{...r,opportunity_record_id:r.opportunity_record_id||r.id};
   return <details key={`${r.id||r.vendor_id||r.sub_id||name}-${index}`} className="vs-card-muted" style={{padding:12,minWidth:0,overflowWrap:'anywhere'}}>
    <summary style={{cursor:'pointer',fontWeight:700}}>{name} · {r.state||r.primary_state||'State not reported'}{modeled?' · Modeled baseline':''}</summary>
    <div style={{display:'grid',gap:8,marginTop:12,minWidth:0}}>
     <div><strong>Category:</strong> {r.category||'Not reported'}</div>
     <div><strong>Services / description:</strong> {r.services||r.description||'Not reported'}</div>
     <div><strong>Source:</strong> {modeled?'Modeled coverage baseline':r.source||'Not reported'}</div>
     {modeled?<p>Planning coverage only. No reported payment, operating vendor availability or committee relationship is established by this row.</p>:<>
      <div><strong>{imported?'Reported loaded spend value':'Stored contract / spend value'}:</strong> {r.source==='sourced_company_directory'?'Not recorded':r.contract_value??r.fec_contract_value??r.total_amount??r.amount??'Not reported'}{r.source!=='sourced_company_directory'&&[r.contract_value,r.fec_contract_value,r.total_amount,r.amount].some(v=>v!==null&&v!==undefined)?' USD':''}</div>
      <div><strong>Stored transaction count:</strong> {r.transaction_count??r.fec_transaction_count??'Not reported'}</div>
      <div><strong>Committee references:</strong> {committeeReferences(r.committee_clients??r.committee_id)}</div>
      <div><strong>Reported committee count:</strong> {r.committee_count??'Not reported'} (may overlap other vendors)</div>
      <div><strong>First reported activity:</strong> {r.first_disbursement_date||r.first_date||'Not included in this response'}</div>
      <div><strong>Last reported activity:</strong> {r.last_disbursement_date||r.last_date||r.disbursement_date||'Not included in this response'}</div>
      <div><strong>Purpose:</strong> {r.purpose||r.disbursement_description||'Not included in this response'}</div>
      <small>Loaded aggregates may include multiple filings or amendments. This view does not certify unique payments, reconciled spending or candidate relationships.</small>
      {url&&<a href={url} target="_blank" rel="noopener noreferrer" style={{color:'#3b82f6',fontWeight:700,textDecoration:'underline'}}>View FEC filing image</a>}
      {!url&&imported&&<small>No transaction-level filing image is supplied with this aggregate. Open supporting evidence below to search the saved filing records.</small>}
      {r.source==='sourced_company_directory'?<p>Company contact profile only; FEC attribution has not been linked.</p>:<SharedConsultantEvidencePanel kind="vendor" entityName={name} cycle={String(actionCycle||'')} contextKey={String(r.id||r.vendor_id||index)}/>}
     </>}
     <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
      <VendorOpportunityAction vendor={actionVendor} cycle={actionCycle} />
      <button type="button" className="vs-button vs-button-secondary" onClick={()=>onInspectVendor?.(actionVendor)}>Inspect vendor in graph</button>
      <GroupTaskAction onCreate={onCreateCommandTask} action={{title:`Review ${name}`,detail:r.services||r.description||`Review ${name} in the selected spend group`,state:r.state||r.primary_state||'',owner:'Operations',priority:modeled?'High':'Medium',vendor_name:name,cycle:actionCycle}} />
     </div>
    </div>
   </details>;
  })}
  {limit<rows.length&&<button type="button" className="vs-button vs-button-secondary" onClick={()=>setLimit(v=>v+10)}>Show 10 more ({rows.length-limit} remaining)</button>}
 </div>;
}
export default function VendorSpendGroupDetails({details,cycle,state,query,fecLoading,fecError,operationalLoading,operationalError,onClose,onInspectVendor,onCreateCommandTask}){
 const {group,imported,operational,modeled}=details;
 return <div style={{display:'grid',gap:16,minWidth:0}}>
  <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><h3 style={{margin:0}}>{group==='All'?'All':group} Spend Group Details</h3><button type="button" className="vs-button vs-button-secondary" onClick={onClose}>Close group details</button></div>
  <p>Transaction period: {cycle||'Not specified'} · State filter: {state||'All loaded states'}{query?` · Search: ${query}`:''}</p>
  <p>These are the records already loaded by this page, not a complete national spending report. The FEC request is bounded to 250 vendor rows. Group labels use keyword classification, with unmatched categories defaulting to Consulting.</p>
  <p>Imported FEC rows, operational directory rows and modeled coverage are shown separately. A vendor can appear in more than one source; do not add the sections together as distinct vendors or payments.</p>
  {fecLoading?<p role="status">Loading FEC vendor records for the current filters…</p>:fecError?<div role="alert">FEC vendor records are unavailable: {fecError}</div>:<Records key={`fec-${group}-${cycle}-${state}-${query}`} rows={imported} label="Imported FEC vendor records" imported cycle={cycle} {...{onInspectVendor,onCreateCommandTask}}/>}
  {operationalLoading?<p role="status">Loading operational vendor records…</p>:operationalError?<div role="alert">Operational directory is unavailable: {operationalError}</div>:<Records key={`ops-${group}-${cycle}-${state}-${query}`} rows={operational} label="Operational directory records" cycle={cycle} {...{onInspectVendor,onCreateCommandTask}}/>}
  <Records key={`model-${group}-${cycle}-${state}-${query}`} rows={modeled} label="Modeled coverage references" modeled cycle={cycle} {...{onInspectVendor,onCreateCommandTask}}/>
 </div>;
}
