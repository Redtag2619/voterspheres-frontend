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
   {rows.map((r,index)=>{const image=String(r.image_number||r.fec_image_number||'');return <article key={index} className="vs-card-muted" style={{padding:12,overflowWrap:'anywhere'}}>
    <strong>{r.payee_name||r.vendor_name}</strong><div>Reported amount: {r.amount??'Not recorded'} USD · Date: {r.disbursement_date||'Not recorded'}</div>
    <div>Committee: {r.committee_name||'Name not recorded'} · {r.committee_id||'ID not recorded'}</div><div>Purpose: {r.purpose||'Not recorded'}</div>
    <div>Transaction ID: {r.transaction_id||'Not retained'} · Cycle: {r.cycle}</div><div>Source: {r.source||'Not recorded'}</div>
    {/^[0-9]{10,30}$/.test(image)?<a href={'https://docquery.fec.gov/cgi-bin/fecimg/?'+image} target="_blank" rel="noopener noreferrer">Open original FEC filing image</a>:<small>An original filing-image reference was not retained with this saved row.</small>}
   </article>;})}
   {data.has_more?<button type="button" disabled={loading||Boolean(error)} onClick={()=>setCursor(data.next_cursor)}>Load more supporting records</button>:null}
   <small>{data.note}</small><button type="button" disabled={loading} onClick={reload}>Reload evidence</button>
  </>:null}
 </section>;
}
