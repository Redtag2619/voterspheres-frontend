import {useEffect,useState} from 'react';
import {api} from '../../services/api';
import {loadSourcedVendorProfiles} from '../../lib/sourcedVendorProfiles.js';
import VendorOpportunityAction from './VendorOpportunityAction.jsx';
export default function SourcedVendorProfiles(){
 const [result,setResult]=useState(null),[error,setError]=useState(''),[query,setQuery]=useState(''),[shown,setShown]=useState(6),[revision,setRevision]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  setResult(null);setError('');
  loadSourcedVendorProfiles(api.vendors,controller.signal).then(data=>{if(active)setResult(data);}).catch(e=>{if(active)setError(e?.message||'Unable to load company contacts.');});
  return()=>{active=false;controller.abort();};
 },[revision]);
 const profiles=result?.profiles||[],term=query.trim().toLowerCase();
 const matches=profiles.filter(v=>[v.vendor_name,v.name,v.website,v.email,v.phone].some(value=>String(value||'').toLowerCase().includes(term)));
 return <section aria-labelledby="sourced-company-heading" style={{border:'2px solid #ff9636',borderRadius:14,padding:18,background:'#101b2e',margin:'16px 0',scrollMarginTop:130}} id="sourced-company-profiles">
  <h2 id="sourced-company-heading" style={{color:'#ffb268',margin:'0 0 8px'}}>Company contacts · sourced profiles</h2>
  <p>Published business websites, emails and phone numbers saved for opportunity research. This section is independent of the map, election cycle and directory filters.</p>
  <p>Company profiles are separate from FEC payee records. A matching name alone does not link spending to a company. Missing contacts are not guessed.</p>
  <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'end',marginBottom:14}}>
   <label style={{display:'grid',gap:6,flex:'1 1 240px'}}>Search company contacts<input value={query} onChange={e=>{setQuery(e.target.value);setShown(6);}} placeholder="Company name, website, email or phone" style={{padding:10,width:'100%',boxSizing:'border-box'}}/></label>
   <button type="button" onClick={()=>setRevision(v=>v+1)}>Refresh contacts</button>
  </div>
  {error?<p role="alert">Company contacts could not be loaded: {error} Use Refresh contacts to retry. This is not confirmation that no profiles exist.</p>:!result?<p role="status">Loading saved company contacts…</p>:<>
   <p role="status">{profiles.length} saved company profiles · {matches.length} match your search</p>
   {result.incomplete?<p role="alert">Directory read limit reached. These profiles may be incomplete.</p>:null}
   {!matches.length?<p>{profiles.length?'No company contacts match this search.':'No sourced company profiles were returned by the vendor API.'}</p>:null}
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,300px),1fr))',gap:14}}>
    {matches.slice(0,shown).map(v=><article key={v.id} style={{border:'1px solid #5c7397',borderRadius:10,padding:14,minWidth:0}}>
     <strong style={{color:'#ffb268'}}>Sourced company profile</strong>
     <h3>{v.vendor_name||v.name}</h3>
     <VendorOpportunityAction vendor={v}/>
     <p style={{fontSize:13}}>FEC identity not linked · Spending not recorded for this company profile.</p>
    </article>)}
   </div>
   {shown<matches.length?<button type="button" onClick={()=>setShown(v=>v+6)} style={{marginTop:14}}>Show more company profiles ({matches.length-shown} remaining)</button>:null}
  </>}
 </section>;
}
