import VendorLinkedEvidence from './VendorLinkedEvidence.jsx';
import VendorLedgerPanel from './VendorLedgerPanel.jsx';
import {useEffect,useRef,useState} from 'react';
import {api} from '../../services/api';
import {evidenceResponse,filingImageLink,initialEvidenceScope} from '../../lib/sharedConsultantEvidence.js';
export default function SharedConsultantEvidencePanel({kind='browse',entityName='',committeeId='',cycle='',contextKey=''}){
 const key=JSON.stringify([kind,entityName,committeeId,String(cycle),contextKey]);
 return ['vendor','consultant'].includes(kind) ? <VendorEvidenceWindow key={key} {...{kind,entityName,committeeId,cycle}}/> : <EvidenceWindow key={key} {...{kind,entityName,committeeId,cycle}}/>;
}
function VendorEvidenceWindow(props){
 const [open,setOpen]=useState(false);
 return <section className="vs-card-muted" style={{padding:16,marginTop:16,minWidth:0}}>
  <button type="button" className="vs-button vs-button-secondary" aria-expanded={open} onClick={()=>setOpen(value=>!value)}>{open?'Close':'Open'} supporting vendor evidence</button>
  {open&&<div style={{display:'grid',gap:12,marginTop:12}}>
   <p>Search saved FEC vendor transactions for {props.entityName||'a reported payee'}. Name matches are supporting research, not verified company identities or consultant relationships.</p>
   <VendorLinkedEvidence vendor={props.entityName} cycle={props.cycle}/>
   <AdditionalArchive name={props.entityName} cycle={props.cycle}/>
   <details><summary>Additional consultant-directory snapshot</summary><p>This separate, limited snapshot may not include this vendor, even when the archive above has records.</p><EvidenceWindow {...props}/></details>
  </div>}
 </section>;
}
function EvidenceWindow({kind,entityName,committeeId,cycle}){
 const [open,setOpen]=useState(false),[scope,setScope]=useState(()=>initialEvidenceScope({kind,entityName,committeeId,cycle})),[draft,setDraft]=useState(scope),[directory,setDirectory]=useState([]),[data,setData]=useState(null),[page,setPage]=useState(1),[revision,setRevision]=useState(0),[loading,setLoading]=useState(false),[error,setError]=useState('');const epoch=useRef(0);
 const scoped=scope.mode==='directory'?Boolean(scope.firm):scope.mode==='committee'?/^C\d{8}$/.test(scope.committee):scope.payee.trim().length>=3;
 useEffect(()=>{if(!open)return;let active=true;api.get('/consultants/shared-evidence/directory').then(({data})=>{if(active&&data?.ok===true&&Array.isArray(data.directory))setDirectory(data.directory);}).catch(()=>{if(active)setError('Evidence directory unavailable. Retry to reload.');});return()=>{active=false;};},[open,revision]);
 useEffect(()=>{
  const generation=++epoch.current;setData(null);setError('');setLoading(false);if(!open||!scoped)return;
  setLoading(true);api.get('/consultants/shared-evidence',{params:{...scope,page:String(page),limit:'10'}}).then(({data:value})=>{if(epoch.current===generation)setData(evidenceResponse(value,scope,page));}).catch(()=>{if(epoch.current===generation)setError('Saved evidence is unavailable for this scope. Check the filters or retry.');}).finally(()=>{if(epoch.current===generation)setLoading(false);});
  return()=>{epoch.current++;};
 },[open,scope,page,revision,scoped]);
 const linkStyle={color:'#3b82f6',fontWeight:700,textDecoration:'underline',textUnderlineOffset:3};
 return <section className="vs-card-muted" style={{padding:16,marginTop:16,minWidth:0,overflowWrap:'anywhere'}}>
  <button type="button" className="vs-button vs-button-secondary" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Close':'Open'} supporting consultant evidence</button>
  {open&&<div style={{display:'grid',gap:12,marginTop:12}}>
   <strong>Saved FEC search evidence · Firm identities unresolved</strong>
   <small>{entityName?`Page context: ${entityName}. `:''}Search results are supporting records, not approved firm matches, current clients, candidate relationships or graph connections.</small>
   {kind==='candidate'&&!committeeId&&<p>No committee ID is available in this candidate context. Enter a known committee ID or explicitly browse a directory firm; browsing does not attach records to this candidate.</p>}
   {kind==='graph'&&<p>Evidence stays separate from graph nodes, edges and scores.</p>}
   <form onSubmit={e=>{e.preventDefault();setPage(1);setScope({...draft,firm:draft.mode==='directory'?draft.firm:'',committee:draft.mode==='committee'?draft.committee.trim().toUpperCase():'',payee:draft.mode==='payee'?draft.payee.trim():''});}} style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'end'}}>
    <label>Search scope<select className="vs-input" value={draft.mode} onChange={e=>setDraft(v=>({...v,mode:e.target.value}))}><option value="directory">Directory firm search</option><option value="payee">Exact reported payee name</option><option value="committee">Committee ID</option></select></label>
    {draft.mode==='directory'?<label>Directory firm<select className="vs-input" value={draft.firm} required onChange={e=>setDraft(v=>({...v,firm:e.target.value}))}><option value="">Choose a firm</option>{directory.map(f=><option key={f.directory_id} value={f.directory_id}>{f.name}</option>)}</select></label>:draft.mode==='committee'?<label>Committee ID<input className="vs-input" required pattern="[Cc][0-9]{8}" maxLength={9} value={draft.committee} onChange={e=>setDraft(v=>({...v,committee:e.target.value}))}/></label>:<label>Reported payee name<input className="vs-input" required minLength={3} maxLength={200} value={draft.payee} onChange={e=>setDraft(v=>({...v,payee:e.target.value}))}/></label>}
    <label>Transaction period<input className="vs-input" aria-label="Evidence transaction period" placeholder="All saved periods" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={draft.cycle} onChange={e=>setDraft(v=>({...v,cycle:e.target.value}))}/></label><button type="submit" className="vs-button">View evidence</button>
   </form>
   <small>Payee matching compares the full reported name after case and punctuation normalization. No company suffixes or aliases are inferred. Directory mode shows broader query hits.</small>
   {!scoped&&<p>Choose an evidence scope to load records.</p>}
   {loading?<p role="status">Loading supporting evidence…</p>:error?<div role="alert">{error} <button type="button" onClick={()=>setRevision(v=>v+1)}>Retry</button></div>:data&&<>
    <small>Snapshot through {data.cutoff} · Saved periods {data.cycles.join(', ')} · {data.total_provider_versions} matching provider versions (not unique payments)</small>
    {data.scope_status==='period_not_in_snapshot'?<p>This transaction period is not in the saved snapshot. No activity conclusion is available.</p>:!data.records.length?<p>No saved records match this scope. This does not establish zero activity or no vendor relationship.</p>:data.records.map(r=><details key={r.version_id} style={{padding:10,minWidth:0,border:'1px solid var(--vs-border, #64748b)',borderRadius:8}}>
     <summary style={{cursor:'pointer'}}>{r.fields.recipient_name||'Payee not reported'} · {r.fields.disbursement_date||'Date not reported'}</summary>
     <p>Committee: {r.fields.committee_id} · Reported amount: {r.fields.disbursement_amount??'Not reported'} USD</p>
     <p>{[r.fields.recipient_city,r.fields.recipient_state,r.fields.recipient_zip].filter(Boolean).join(', ')}</p>
     <small>Directory search associations: {r.directory_associations.map(a=>a.name).join('; ')}. These are query memberships, not confirmed identities.</small>
     <p>Transaction: {r.fields.transaction_id||'Not reported'} · Sub-ID: {r.fields.sub_id||'Not reported'} · File: {r.fields.file_number||'Not reported'}</p>
     <small>Report: {r.fields.report_type||'Not reported'} · Amendment: {r.fields.amendment_indicator||'Not reported'}. Filing chain not reconciled.</small>
     <p>{filingImageLink(r.fields.image_number)?<a style={linkStyle} href={filingImageLink(r.fields.image_number)} target="_blank" rel="noopener noreferrer">View FEC filing image</a>:'Filing image link unavailable'}</p>
     <div style={{color:'#d97706'}}><strong>Source payload SHA-256</strong><code style={{display:'block',color:'inherit',overflowWrap:'anywhere'}}>{r.payload_sha256}</code></div>
    </details>)}
    <div style={{display:'flex',gap:10,alignItems:'center'}}><button type="button" disabled={page<=1} onClick={()=>setPage(v=>v-1)}>Previous</button><span>Page {page}</span><button type="button" disabled={!data.has_more} onClick={()=>setPage(v=>v+1)}>Next</button></div>
   </>}
  </div>}
 </section>;
}

function AdditionalArchive({name,cycle}){const [open,setOpen]=useState(false);return <details onToggle={event=>setOpen(event.currentTarget.open)}><summary>Search additional retained national archive records</summary>{open?<VendorLedgerPanel initialName={name} initialCycle={cycle} embedded/>:null}</details>;}
