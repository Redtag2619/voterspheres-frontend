import { useEffect, useState } from "react";
import { api } from "../services/api";
import PageShell from "../components/ui/PageShell";
import SectionCard from "../components/ui/SectionCard";
import StatCard from "../components/ui/StatCard";
import Badge from "../components/ui/Badge";
import ConsultantMarketplaceLegacy from "./ConsultantMarketplaceLegacy";
import { PAGE_SIZE, safeWebsite, safeContactHref, directoryError } from "../lib/consultantDirectoryRead.mjs";

import { readQualifiedDirectory, SPECIALTIES } from "../lib/consultantQualificationRead.mjs";
import { qualificationCoverage, hasQualificationFilters, clearQualificationFilters } from "../lib/consultantMarketplaceState.mjs";

const initialFilters={q:"",contact:"all",specialty:"all",evidence:"all",offset:0,limit:PAGE_SIZE};
const format=n=>typeof n==="number"?n.toLocaleString("en-US"):"—";
function SourceLink({url,children}){
 const safe=safeWebsite(url);
 return safe?<a href={safe} target="_blank" rel="noopener noreferrer" style={{textDecoration:"underline",overflowWrap:"anywhere"}}>{children}</a>:<span>{children} (link unavailable)</span>;
}
function Contact({type,value}){
 const href=safeContactHref(type,value);
 return <div style={{overflowWrap:"anywhere"}}><strong>{type==="phone"?"Phone":"Email"}:</strong>{" "}{href?<a href={href} style={{textDecoration:"underline"}}>{value}</a>:value||"Not recorded"}</div>;
}
function QualificationProfile({profile}){
 if(!profile||profile.status==="unavailable")return <p style={{margin:0,color:"var(--vs-text-muted,inherit)"}}>Qualification evidence is unavailable.</p>;
 if(profile.status==="unreviewed")return <p style={{margin:0}}>Professional evidence review pending or no active source-reviewed claims. No specialty or qualification inferred.</p>;
 const label=c=>c.kind==="service"?SPECIALTIES[c.value]:c.kind==="founded_year"?"Founded: "+c.value:c.value;
 return <div className="vs-stack" style={{gap:8}}>
  <div><Badge tone="info">Source-reviewed evidence</Badge></div>
  {profile.specialties.length>0&&<div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{profile.specialties.map(k=><Badge key={k} tone="default">{SPECIALTIES[k]}</Badge>)}</div>}
  <details>
   <summary style={{cursor:"pointer"}}>Professional evidence ({profile.evidence.length})</summary>
   <div className="vs-stack" style={{paddingTop:8}}>
    {profile.evidence.map(c=><div key={c.id} style={{padding:8,borderLeft:"2px solid currentColor",overflowWrap:"anywhere"}}>
     <div><strong>{label(c)}</strong></div>
     <div>{c.evidence_summary}</div>
     <small>{c.source_kind==="firm_published"?"Firm-published claim":"Issuer-published record"} · <SourceLink url={c.source_url}>{c.source_publisher}</SourceLink></small>
     <small>Source observed {c.source_observed_on} · Reviewed {c.reviewed_on}{c.valid_until?" · Documented expiry "+c.valid_until:""}</small>
    </div>)}
    <small>Source review is not professional certification, an endorsement, or confirmation of current availability.</small>
   </div>
  </details>
 </div>;
}
function ConsultantCard({row}){
 const complete=row.contact_status==="complete";
 return <article className="vs-card-muted" style={{padding:16,minWidth:0,display:"grid",gap:10}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"start",gap:10,flexWrap:"wrap"}}>
   <h3 style={{margin:0,fontSize:"1.1rem",overflowWrap:"anywhere"}}>{row.name}</h3>
   <Badge tone={complete?"active":"default"}>{complete?"Phone + email":row.contact_status==="partial"?"One contact field":"No contact fields"}</Badge>
  </div>
  <div><SourceLink url={row.website}>Official website</SourceLink></div>
  <Contact type="phone" value={row.phone}/><Contact type="email" value={row.email}/>
  <QualificationProfile profile={row.qualification_profile}/>
  <details>
   <summary style={{cursor:"pointer"}}>Directory sources</summary>
   <div className="vs-stack" style={{paddingTop:8}}>
    <div><SourceLink url={row.directory_source_url}>Curated directory source</SourceLink>{row.directory_source_date? " · Original source observation: "+row.directory_source_date:""}</div>
    <div><SourceLink url={row.contact_source_urls.website}>Website source</SourceLink></div>
    {row.phone&&<div><SourceLink url={row.contact_source_urls.phone}>Phone source</SourceLink></div>}
    {row.email&&<div><SourceLink url={row.contact_source_urls.email}>Email source</SourceLink></div>}
   </div>
  </details>
 </article>;
}
function CuratedDirectory(){
 const [draft,setDraft]=useState("");
 const [filters,setFilters]=useState(initialFilters);
 const [revision,setRevision]=useState(0);
 const [read,setRead]=useState(null);
 const key=JSON.stringify([filters,revision]);
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  readQualifiedDirectory(api,filters,controller.signal).then(data=>{
   if(active)setRead({key,data});
  }).catch(error=>{
   if(active)setRead({key,error:directoryError(error)});
  });
  return ()=>{active=false;controller.abort();};
 },[filters,revision,key]);
 const current=read?.key===key?read:null;
 const data=current?.data,summary=data?.summary,qualification=data?.qualification_summary;
 // Only render counts from the current response; never carry old facet counts into a new request.
 const qualificationAvailable=qualification?.status==="available";
 const facets=qualificationAvailable?qualification.specialties:null;
 const coverage=qualificationCoverage(data);
 const qualificationFiltered=hasQualificationFilters(filters);
 const resetQualification=()=>setFilters(clearQualificationFilters);
 const clear=()=>{setDraft("");setFilters({...initialFilters});};
 function search(event){event.preventDefault();setFilters(f=>({...f,q:draft.trim(),offset:0}));}
 return <>
  <div className="vs-grid-4">
   <StatCard label="Curated profiles" value={format(data?.unfiltered_total)} subtext="Vendor Network identities"/>
   <StatCard label="Phone + email" value={format(summary?.both)} subtext="Both contact fields present"/>
   <StatCard label="At least one contact" value={format(summary?.at_least_one)} subtext="Phone or email present"/>
   <StatCard label="No contact fields" value={format(summary?.neither)} subtext="Website remains available"/>
  </div>
  <SectionCard title="Consultant directory" subtitle="Browse curated political consulting resources from the Vendor Network." right={<Badge tone={data?"active":current?.error?"danger":"default"}>{data?"Directory loaded":current?.error?"Unavailable":"Loading"}</Badge>}>
   <div className="vs-grid-4">
    <StatCard label="Profiles with reviewed evidence" value={format(coverage?.documented)} subtext="At least one active source-reviewed claim"/>
    <StatCard label="Profiles without reviewed evidence" value={format(coverage?.unreviewed)} subtext="No active reviewed claims"/>
    <StatCard label="Active evidence records" value={format(coverage?.activeClaims)} subtext="Source-reviewed claims across visible firms"/>
    <StatCard label="Documentation coverage" value={coverage?.percent==null?"—":coverage.percent.toFixed(2)+"%"} subtext={coverage?format(coverage.documented)+" of "+format(coverage.visible)+" visible firms":"Qualification data not available"}/>
   </div>
   {data&&!qualificationAvailable&&<p role="status">{qualification?.status==="not_deployed"?"Professional evidence is not deployed on this endpoint.":"Professional evidence is unavailable."} Directory contacts remain accessible. Specialty and evidence filters are unavailable.</p>}
   {qualificationAvailable&&qualification.expired_claims>0&&<p role="status">{format(qualification.expired_claims)} reviewed evidence records expired and are withheld.</p>}
   <p>Directory identities and stored contact provenance are reconciled against the curated inventory. Published evidence is reviewed separately from contact information. Professional qualifications, current availability, contact delivery and FEC relationships are not independently verified. The directory is alphabetical, not a quality ranking.</p>
   <form onSubmit={search} className="vs-stack">
    <div className="vs-grid-2">
     <label>Firm name<input className="vs-input" value={draft} maxLength={120} onChange={e=>setDraft(e.target.value)} placeholder="Search by firm name" /></label>
     <label>Contact fields<select className="vs-select" value={filters.contact} onChange={e=>setFilters(f=>({...f,contact:e.target.value,offset:0}))}>
      <option value="all">All profiles</option><option value="complete">Phone and email</option><option value="partial">One contact field</option><option value="missing">Neither field</option>
     </select></label>
    </div>
    <div className="vs-grid-2">
     <label>Documented specialty<select className="vs-select" disabled={!facets} value={filters.specialty} onChange={e=>setFilters(f=>({...f,specialty:e.target.value,offset:0}))}>
      <option value="all">All specialties</option>
      {Object.entries(SPECIALTIES).map(([value,label])=><option key={value} value={value}>{label}{facets?" ("+(facets.find(x=>x.key===value)?.count??0)+")":""}</option>)}
     </select></label>
     <label>Professional evidence<select className="vs-select" disabled={!facets} value={filters.evidence} onChange={e=>setFilters(f=>({...f,evidence:e.target.value,offset:0}))}>
      <option value="all">All profiles</option><option value="documented">Source-reviewed evidence</option><option value="unreviewed">No active reviewed evidence</option>
     </select></label>
    </div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button className="vs-button" type="submit">Search</button><button className="vs-button vs-button-secondary" type="button" onClick={clear}>Clear filters</button>{qualificationFiltered&&<button className="vs-button vs-button-secondary" type="button" onClick={resetQualification}>Clear qualification filters</button>}</div>
   </form>
   {!current?<p role="status">Loading consultant directory…</p>:current.error?<div role="alert" className="vs-banner vs-banner-danger">
     <p>{current.error}</p>
     {qualificationFiltered&&<p>To try browsing directory contacts without qualification filters, clear only those filters. Your firm search and contact selection will be kept.</p>}
     <button className="vs-button vs-button-secondary" type="button" onClick={()=>setRevision(v=>v+1)}>Retry</button>
    </div>:<>
    {data.held_profiles>0&&<p role="status">{format(data.held_profiles)} profiles withheld for directory identity review and excluded from visible-firm metrics.</p>}
    <p aria-live="polite">{data.results.length? ("Showing "+format(data.offset+1)+"–"+format(data.offset+data.results.length)+" of "+format(data.total)+" matching profiles") : data.total?"No profiles on this page. Return to the previous page or clear filters.":"No curated profiles match these filters."}</p>
    <div className="vs-grid-2">{data.results.map(row=><ConsultantCard key={row.directory_key} row={row}/>)}</div>
    <div style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap",marginTop:16}}>
     <button type="button" className="vs-button vs-button-secondary" disabled={filters.offset===0} onClick={()=>setFilters(f=>({...f,offset:Math.max(0,f.offset-f.limit)}))}>Previous</button>
     <button type="button" className="vs-button" disabled={!data.has_more} onClick={()=>setFilters(f=>({...f,offset:f.offset+f.limit}))}>Next</button>
    </div>
   </>}
  </SectionCard>
 </>;
}
export default function ConsultantMarketplace(){
 const [legacy,setLegacy]=useState(false);
 const controls=<div style={{display:"flex",gap:8,flexWrap:"wrap",paddingBlock:8}}>
  <button type="button" aria-pressed={!legacy} className={legacy?"vs-button vs-button-secondary":"vs-button"} onClick={()=>setLegacy(false)}>Curated directory</button>
  <button type="button" aria-pressed={legacy} className={legacy?"vs-button":"vs-button vs-button-secondary"} onClick={()=>setLegacy(true)}>Historical consultant data</button>
 </div>;
 if(legacy)return <>{controls}<div className="vs-banner" style={{marginBottom:12}}>Historical imported records may include repeated names, non-consultant payees and demo data. This is not the curated firm directory. Existing enrichment tools act on historical records only.</div><ConsultantMarketplaceLegacy/></>;
 return <PageShell eyebrow="Consultant Marketplace" title="Political consulting resources" description="Explore curated U.S. political consulting firm profiles and their recorded contact sources.">
  {controls}<CuratedDirectory/>
 </PageShell>;
}
