import {useEffect,useRef,useState} from 'react';
import {api} from '../../services/api';
export default function DirectMailEvidencePanel({directoryId}){
 const [open,setOpen]=useState(false),[data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(false),[revision,setRevision]=useState(0);
 const [query,setQuery]=useState(''),[filters,setFilters]=useState({q:'',committee:'',from:'',through:''}),[page,setPage]=useState(1);const epoch=useRef(0);
 useEffect(()=>{
  const generation=++epoch.current;setData(null);setError('');setLoading(false);if(!open)return;
  setLoading(true);api.get('/consultants/direct-mail-evidence',{params:{firm:directoryId,...filters,page,limit:10}}).then(({data:value})=>{
   if(epoch.current!==generation)return;
   if(value?.ok!==true||value.identity_status!=='unresolved'||value.firm?.directory_id!==directoryId||value.page!==page||!Array.isArray(value.records))throw Error();
   setData(value);
  }).catch(()=>{if(epoch.current===generation)setError('Saved evidence is unavailable. Retry after the backend evidence deployment is live.');}).finally(()=>{if(epoch.current===generation)setLoading(false);});
  return()=>{epoch.current++;};
 },[open,directoryId,filters,page,revision]);
 function image(value){return typeof value==='string'&&/^\d{10,30}$/.test(value)?'https://docquery.fec.gov/cgi-bin/fecimg/?'+value:null;}
 return <div style={{borderTop:'1px solid var(--vs-border, #ccd5df)',paddingTop:10}}>
  <button type="button" className="vs-button vs-button-secondary" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Close':'Open'} saved search evidence</button>
  {open&&<div style={{display:'grid',gap:10,marginTop:12}}>
   <strong>Unverified name-query results · Identity unresolved</strong>
   <small>These hits may include other companies. Provider versions are not unique payments or mailing counts. Candidate relationships and spending totals are not established.</small>
   <form onSubmit={e=>{e.preventDefault();setPage(1);setFilters(old=>({...old,q:query.trim()}));}} style={{display:'flex',gap:8,flexWrap:'wrap'}}>
    <input aria-label="Reported payee name" placeholder="Reported payee name" value={query} onChange={e=>setQuery(e.target.value)} maxLength={200}/><button type="submit">Search payees</button>
   </form>
   {loading?<p role="status">Loading saved evidence…</p>:error?<div role="alert">{error} <button type="button" onClick={()=>setRevision(v=>v+1)}>Retry</button></div>:data&&<>
    <small>Historical snapshot through {data.cutoff} · Transaction periods {data.cycles.join(', ')} · {data.total_provider_versions} matching provider versions</small>
    {!data.records.length?<p>No saved hits match this view. This does not establish zero activity.</p>:data.records.map(row=><details key={row.version_id} style={{padding:8,border:'1px solid var(--vs-border, #ccd5df)',overflowWrap:'anywhere'}}>
     <summary>{row.fields.recipient_name||'Payee not reported'} · {row.fields.disbursement_date||'Date not reported'}</summary>
     <p>Committee ID: {row.fields.committee_id} · Reported amount: {row.fields.disbursement_amount??'Not reported'} USD</p>
     <p>{[row.fields.recipient_city,row.fields.recipient_state,row.fields.recipient_zip].filter(Boolean).join(', ')}</p>
     <small>Filing/amendment chain not reconciled. {row.directory_ids.length>1?'This version appears in multiple firm searches.':''}</small>
     <small>Transaction ID: {row.fields.transaction_id||'Not reported'} · Provider sub-ID: {row.fields.sub_id||'Not reported'}</small>
     <small>File: {row.fields.file_number||'Not reported'} · Report: {row.fields.report_type||'Not reported'} · Amendment: {row.fields.amendment_indicator||'Not reported'}</small>
     {image(row.fields.image_number)&&<a href={image(row.fields.image_number)} target="_blank" rel="noopener noreferrer" style={{display:"inline-flex",alignItems:"center",padding:"10px 14px",margin:"8px 0",borderRadius:8,background:"#174ea6",color:"#ffffff",fontWeight:700,textDecoration:"underline",textUnderlineOffset:3}}>View FEC filing image</a>}
     <div style={{marginTop:8,padding:12,borderRadius:8,border:"1px solid #a16207",background:"#fef3c7",color:"#422006",overflowWrap:"anywhere"}}><strong>Source payload SHA-256</strong><code style={{display:"block",marginTop:6,fontSize:12}}>{row.payload_sha256}</code></div>
    </details>)}
    <div style={{display:'flex',gap:10,alignItems:'center'}}><button type="button" disabled={page<=1} onClick={()=>setPage(v=>v-1)}>Previous</button><span>Page {page}</span><button type="button" disabled={!data.has_more} onClick={()=>setPage(v=>v+1)}>Next</button></div>
   </>}
  </div>}
 </div>;
}
