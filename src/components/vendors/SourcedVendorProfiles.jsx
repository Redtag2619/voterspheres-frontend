import {useEffect,useState} from 'react';
import {api} from '../../services/api';
import {directoryProfileType} from '../../lib/directoryProfileType.js';
import {loadSourcedVendorProfiles} from '../../lib/sourcedVendorProfiles.js';
import VendorOpportunityAction from './VendorOpportunityAction.jsx';
export default function SourcedVendorProfiles(){
 const [result,setResult]=useState(null),[error,setError]=useState(''),[query,setQuery]=useState(''),[shown,setShown]=useState(6),[revision,setRevision]=useState(0),[type,setType]=useState('all');
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  setResult(null);setError('');
  loadSourcedVendorProfiles(api.vendors,controller.signal).then(data=>{if(active)setResult(data);}).catch(e=>{if(active)setError(e?.message||'Unable to load company contacts.');});
  return()=>{active=false;controller.abort();};
 },[revision]);
 const profiles=result?.profiles||[],term=query.trim().toLowerCase();
 const matches=profiles.filter(v=>{const info=directoryProfileType(v);return (type==='all'||info.type===type||type==='political_organization'&&['political_committee','website_identified_organization'].includes(info.type))&&[v.vendor_name,v.name,v.website,v.email,v.phone,info.committeeId].some(value=>String(value||'').toLowerCase().includes(term));});
 return <section aria-labelledby="sourced-company-heading" style={{border:'2px solid #ff9636',borderRadius:14,padding:18,background:'#101b2e',margin:'16px 0',scrollMarginTop:130}} id="sourced-company-profiles">
  <h2 id="sourced-company-heading" style={{color:'#ffb268',margin:'0 0 8px'}}>Business and organization contacts · sourced profiles</h2>
  <p>Published websites, emails and phone numbers saved for opportunity research. This section is independent of the map, election cycle and directory filters.</p>
  <p>Contact profiles are separate from FEC payee records. A matching name alone does not establish a spending relationship. Missing contacts are not guessed.</p>
  <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'end',marginBottom:14}}>
   <label style={{display:'grid',gap:6,flex:'1 1 240px'}}>Search contacts<input value={query} onChange={e=>{setQuery(e.target.value);setShown(6);}} placeholder="Name, committee ID, website, email or phone" style={{padding:10,width:'100%',boxSizing:'border-box'}}/></label>
   <label style={{display:'grid',gap:6}}>Profile type<select value={type} onChange={e=>{setType(e.target.value);setShown(6);}}><option value="all">All profile types</option><option value="business">Businesses</option><option value="political_organization">Political organizations</option><option value="review">Needs type review</option></select></label>
   <button type="button" onClick={()=>setRevision(v=>v+1)}>Refresh contacts</button>
  </div>
  {error?<p role="alert">Contacts could not be loaded: {error} Use Refresh contacts to retry. This is not confirmation that no profiles exist.</p>:!result?<p role="status">Loading saved contacts…</p>:<>
   <p role="status">{profiles.length} saved contact profiles · {matches.length} match your search and type filter</p>
   {result.incomplete?<p role="alert">Directory read limit reached. These profiles may be incomplete.</p>:null}
   {!matches.length?<p>{profiles.length?'No contacts match this search and type filter.':'No sourced contact profiles were returned by the vendor API.'}</p>:null}
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,300px),1fr))',gap:14}}>
    {matches.slice(0,shown).map(v=><article key={v.id} style={{border:'1px solid #5c7397',borderRadius:10,padding:14,minWidth:0}}>
     <strong style={{color:'#ffb268'}}>{directoryProfileType(v).label}</strong>
     <h3>{v.vendor_name||v.name}</h3>
     {directoryProfileType(v).type==='website_identified_organization'?<p>Identified from its official website. Federal committee registration is not supplied for this profile.</p>:null}
     {directoryProfileType(v).type==='review'?<p>Identity metadata needs review before creating an opportunity from this profile.</p>:<VendorOpportunityAction vendor={v}/>}
     {directoryProfileType(v).registrationUrl?<p><a href={directoryProfileType(v).registrationUrl} target="_blank" rel="noopener noreferrer" style={{color:'#ffb268',fontWeight:700,textDecoration:'underline'}}>View FEC committee registration · {directoryProfileType(v).committeeId}</a><br/><small>Registration identifies this organization. It does not link this profile to a payee or payment.</small></p>:null}
     <p style={{fontSize:13}}>Payee identity not linked · Spending not attached to this contact profile.</p>
    </article>)}
   </div>
   {shown<matches.length?<button type="button" onClick={()=>setShown(v=>v+6)} style={{marginTop:14}}>Show more profiles ({matches.length-shown} remaining)</button>:null}
  </>}
 </section>;
}
