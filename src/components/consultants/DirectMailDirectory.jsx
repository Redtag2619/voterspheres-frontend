import CreateOpportunityLink from "../opportunities/CreateOpportunityLink.jsx";
import {useEffect,useRef} from "react";
import {useSearchParams} from "react-router-dom";
import DirectMailEvidencePanel from './DirectMailEvidencePanel';
import DirectMailRecoveredEvidence from './DirectMailRecoveredEvidence.jsx';
import SectionCard from '../ui/SectionCard';
import EmptyState from '../ui/EmptyState';
function web(value){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}}
export default function DirectMailDirectory({rows=[],total=0,loading=false,error='',onReload}){
 const [params]=useSearchParams(),focus=useRef(null),target=params.get('directory_id');
 useEffect(()=>{if(!loading&&target&&focus.current){focus.current.focus({preventScroll:true});focus.current.scrollIntoView({block:'center',behavior:'auto'});}},[loading,target,rows]);
 return <SectionCard title="Sourced Direct Mail Directory" subtitle="Public firm listings researched December 8, 2026. These are separate from FEC payment records and rankings." right={<button type="button" className="vs-button vs-button-secondary" onClick={onReload} disabled={loading}>{loading?'Loading…':'Reload directory'}</button>}>
  <p style={{color:'var(--vs-text-muted)',fontSize:12}}>Services and reach are described by the firms. Listed contacts have not been independently verified. Recovered payment evidence, where shown, is a dated and limited snapshot with identity and filing review pending. No reconciled spending total or influence assessment is published here. Existing FEC records are not merged or changed.</p>
  {error?<div className="vs-banner" role="alert">{error}</div>:loading?<div role="status">Loading directory listings…</div>:<>
   <p role="status">{rows.length} of {total} directory listings match the filters.</p>
   {!rows.length?<EmptyState text="No directory listings match these filters. Clear filters to see the researched list." />:<div className="vs-grid-2" style={{alignItems:'start'}}>{rows.map(row=><article ref={row.directory_id===target?focus:null} tabIndex={row.directory_id===target?-1:undefined} key={row.directory_id} className="vs-card-muted" style={{padding:16,minWidth:0,overflowWrap:'anywhere',display:'grid',gap:10}}>
    <h3 style={{margin:0}}>{row.name}</h3>
    <CreateOpportunityLink kind="directory" entityKey={row.directory_id} />
    <div>Direct Mail · {row.state||'Location not assigned'}</div>
    <div>{row.services}</div>
    <small>{row.location_note}</small>
    <div>{web(row.website)?<a href={web(row.website)} target="_blank" rel="noreferrer" style={{color:"#3b82f6",fontWeight:700,textDecoration:"underline",textUnderlineOffset:3}}>Official website</a>:null}</div>
    {row.email?<div>Public business email: <a href={`mailto:${row.email}`}>{row.email}</a></div>:null}
    {row.phone?<div>Public business phone: <a href={`tel:${String(row.phone).replace(/[^+\d]/g,'')}`}>{row.phone}</a></div>:null}
    <small>{row.contact_status} · Researched {row.research_date}</small>
    <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>{(row.sources||[]).filter(source=>web(source.url)).map(source=><a key={source.url} href={web(source.url)} target="_blank" rel="noreferrer">{source.label} source</a>)}</div>
    <DirectMailRecoveredEvidence row={row} />
    <DirectMailEvidencePanel directoryId={row.directory_id}/>
   </article>)}</div>}
  </>}
 </SectionCard>;
}
