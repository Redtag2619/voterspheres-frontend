import {vendorFilingLink} from '../../lib/vendorFilingLink.js';
import {useEffect,useRef,useState} from 'react';
import {api} from '../../services/api';
export default function VendorLinkedEvidence({vendor='',cycle=''}){
 return <Evidence key={JSON.stringify([vendor,String(cycle)])} vendor={vendor} cycle={String(cycle)}/>;
}
function Evidence({vendor,cycle}){
 const [rows,setRows]=useState([]),[data,setData]=useState(null),[cursor,setCursor]=useState(''),[revision,setRevision]=useState(0),[loading,setLoading]=useState(false),[error,setError]=useState('');const epoch=useRef(0);
 const valid=Boolean(vendor.trim())&&/^\d{4}$/.test(cycle)&&Number(cycle)>=2026&&Number(cycle)<=2200&&Number(cycle)%2===0;
 useEffect(()=>{
  const generation=++epoch.current;if(!valid)return;setLoading(true);setError('');
  api.get('/vendor-fec/evidence',{timeout:25000,skipWorkspaceInjection:true,params:{vendor,cycle,...(cursor?{cursor}:{})}}).then(({data:value})=>{
   if(epoch.current!==generation)return;
   if(value?.ok!==true||value.source!=='published_vendor_spending'||value.scope?.vendor!==vendor||String(value.scope?.cycle)!==cycle||!Array.isArray(value.records)||value.records.length>25||!Number.isSafeInteger(value.total_saved_rows)||typeof value.has_more!=='boolean'||value.has_more&&typeof value.next_cursor!=='string'||value.records.some(row=>row.vendor_name!==vendor||String(row.cycle)!==cycle))throw Error('Evidence response did not match the selected vendor and cycle.');
   setData(value);setRows(previous=>cursor?[...previous,...value.records]:value.records);
  }).catch(e=>{if(epoch.current===generation)setError(e.response?.data?.error||e.message||'Saved vendor evidence could not be loaded.');}).finally(()=>{if(epoch.current===generation)setLoading(false);});
  return()=>{epoch.current++;};
 },[vendor,cycle,cursor,revision,valid]);
 function reload(){setRows([]);setData(null);setCursor('');setRevision(value=>value+1);}
 return <section aria-label="Records supporting displayed vendor spending" style={{display:'grid',gap:10}}>
  <h4>Records supporting saved vendor spending</h4>
  <p>Exact saved vendor: <strong>{vendor||'Not selected'}</strong> · Election cycle: {cycle||'Not selected'}. Includes all saved states and categories for this vendor and cycle; a filtered card amount may cover fewer rows.</p>
  {!valid?<p>Select a vendor and an explicit supported election cycle to load evidence.</p>:null}
  {loading?<p role="status">Loading saved spending records...</p>:null}
  {error?<div role="alert">{error} <button type="button" onClick={reload}>Reload evidence</button></div>:null}
  {data?<><p>{rows.length} of {data.total_saved_rows} saved rows shown. These are source observations, not reconciled unique payments.</p>
   {!rows.length?<p>No published spending rows are currently available for this exact vendor name and cycle. The displayed card may be from another source or an older response. Refresh Vendor Network; missing details do not establish zero activity.</p>:null}
   {rows.map((r,index)=>{const filing=vendorFilingLink(r);return <article key={index} className="vs-card-muted" style={{padding:12,overflowWrap:'anywhere'}}>
    <strong>{r.payee_name||r.vendor_name}</strong><div>Reported amount: {r.amount??'Not recorded'} USD · Date: {r.disbursement_date||'Not recorded'}</div>
    <div>Committee: {r.committee_name||'Name not recorded'} · {r.committee_id||'ID not recorded'}</div><div>Purpose: {r.purpose||'Not recorded'}</div>
    <div>Transaction ID: {r.transaction_id||'Not retained'} · Cycle: {r.cycle}</div><div>Source: {r.source||'Not recorded'}</div>
    {filing?<div style={{marginTop:12,padding:12,border:'2px solid #ff9636',borderRadius:10,background:'#172033'}}>
     <a href={filing.url} target="_blank" rel="noopener noreferrer" aria-label={`Open original FEC filing image for ${r.payee_name||r.vendor_name}, ${r.disbursement_date||'date not recorded'}`} style={{display:'inline-flex',alignItems:'center',padding:'12px 18px',borderRadius:8,background:'#ff9636',color:'#101827',fontWeight:800,textDecoration:'underline',textUnderlineOffset:3}}>Open original FEC filing image ↗</a>
     <small style={{display:'block',marginTop:8,color:'#f8fafc',overflowWrap:'anywhere'}}>FEC image reference: {filing.number} · Opens in a new tab</small>
    </div>:<small>{r.filing_image_status==='conflicting_references'?'Conflicting saved filing-image references require review.':'An original filing-image reference was not retained or could not be matched to this saved row.'}</small>}

   </article>;})}
   {data.has_more?<button type="button" disabled={loading||Boolean(error)} onClick={()=>setCursor(data.next_cursor)}>Load more supporting records</button>:null}
   <small>{data.note}</small><button type="button" disabled={loading} onClick={reload}>Reload evidence</button>
  </>:null}
 </section>;
}
