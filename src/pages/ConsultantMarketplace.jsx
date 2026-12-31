import {useEffect,useMemo,useState} from "react";
import {useLocation,useNavigate} from "react-router-dom";
import {consultantSearch,writeConsultantSearch,CONSULTANT_DEFAULTS,CONSULTANT_MAX_OFFSET,pagePosition,canAdvance} from "../lib/directoryNavigationSR132.mjs";
import {api} from "../services/api";
import {useAuth} from "../context/AuthContext.jsx";
import PageShell from "../components/ui/PageShell";
import CreateOpportunityLink from "../components/opportunities/CreateOpportunityLink.jsx";
import ConsultantMarketplaceLegacy from "./ConsultantMarketplaceLegacy";
import {safeWebsite,safeContactHref,directoryError} from "../lib/consultantDirectoryRead.mjs";
import {readQualifiedDirectory,SPECIALTIES} from "../lib/consultantQualificationRead.mjs";
import {qualificationCoverage,hasQualificationFilters,clearQualificationFilters} from "../lib/consultantMarketplaceState.mjs";
import {marketplaceOpportunityVendorId,marketplaceWebsiteLabel,paginationLabel} from "../lib/consultantMarketplacePresentation.mjs";
import "./styles/ConsultantMarketplace.css";

const initialFilters=CONSULTANT_DEFAULTS;
const format=n=>typeof n==="number"?n.toLocaleString("en-US"):"—";

function SourceLink({url,children}){
  const safe=safeWebsite(url);
  return safe?<a href={safe} target="_blank" rel="noopener noreferrer" className="cm62-link">{children}</a>:<span>{children} (link unavailable)</span>;
}

function Contact({type,value}){
  const href=safeContactHref(type,value);
  return <div className="cm62-contact-field">
    <dt>{type==="phone"?"Phone":"Email"}</dt>
    <dd>{href?<a className="cm62-link" href={href}>{value}</a>:value||"Not recorded"}</dd>
  </div>;
}

function QualificationProfile({profile}){
  if(!profile||profile.status==="unavailable")return <div className="cm62-qualification">
    <span className="cm62-status cm62-status-muted">Evidence unavailable</span>
    <p>Qualification evidence is unavailable.</p>
  </div>;
  if(profile.status==="unreviewed")return <div className="cm62-qualification">
    <span className="cm62-status cm62-status-pending">No active reviewed evidence</span>
    <p>Professional evidence review pending or no active source-reviewed claims. No specialty or qualification inferred.</p>
  </div>;
  const label=c=>c.kind==="service"?SPECIALTIES[c.value]:c.kind==="founded_year"?"Founded: "+c.value:c.value;
  return <div className="cm62-qualification">
    <span className="cm62-status cm62-status-reviewed">Source-reviewed evidence</span>
    {profile.specialties.length>0&&<ul className="cm62-specialties" aria-label="Documented specialties">
      {profile.specialties.map(k=><li key={k}>{SPECIALTIES[k]}</li>)}
    </ul>}
    <details className="cm62-disclosure">
      <summary>Professional evidence <span className="cm62-count">{format(profile.evidence.length)}</span></summary>
      <div className="cm62-evidence-list">
        {profile.evidence.map(c=><div key={c.id} className="cm62-evidence-record">
          <strong>{label(c)}</strong>
          <p>{c.evidence_summary}</p>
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
  const website=marketplaceWebsiteLabel(row.website);
  const vendorId=marketplaceOpportunityVendorId(row);
  return <article className="cm62-card" aria-label={row.name}>
    <header className="cm62-card-head">
      <div className="cm62-card-identity">
        <h3>{row.name}</h3>
        <div className="cm62-website"><SourceLink url={row.website}>{website||"Official website"}</SourceLink></div>
      </div>
      <span className={complete?"cm62-contact-badge cm62-contact-complete":"cm62-contact-badge"}>
        {complete?"Phone + email":row.contact_status==="partial"?"One contact field":"No contact fields"}
      </span>
    </header>
    <dl className="cm62-contact"><Contact type="phone" value={row.phone}/><Contact type="email" value={row.email}/></dl>
    <QualificationProfile profile={row.qualification_profile}/>
    <details className="cm62-disclosure cm62-directory-sources">
      <summary>Directory sources</summary>
      <div className="cm62-evidence-list">
        <div><SourceLink url={row.directory_source_url}>Curated directory source</SourceLink>{row.directory_source_date?" · Original source observation: "+row.directory_source_date:""}</div>
        <div><SourceLink url={row.contact_source_urls.website}>Website source</SourceLink></div>
        {row.phone&&<div><SourceLink url={row.contact_source_urls.phone}>Phone source</SourceLink></div>}
        {row.email&&<div><SourceLink url={row.contact_source_urls.email}>Email source</SourceLink></div>}
      </div>
    </details>
    <div className="cm62-card-actions">
      {vendorId?<CreateOpportunityLink kind="vendor" entityKey={vendorId}/>:
        <span className="cm62-action-unavailable">Opportunity unavailable: no eligible Vendor Network record ID.</span>}
    </div>
  </article>;
}

function Metric({label,value,description,coverage}){
  return <div className="cm62-metric">
    <span className="cm62-metric-label">{label}</span>
    <strong className="cm62-metric-value">{value}</strong>
    {coverage!=null&&<progress className="cm62-progress" max={100} value={coverage} aria-label="Documentation coverage"/>}
    <span className="cm62-metric-description">{description}</span>
  </div>;
}

function DirectoryOverview({data,coverage}){
  const summary=data?.summary;
  return <section className="cm62-overview" aria-label="Directory coverage">
    <div className="cm62-metrics">
      <Metric label="Curated profiles" value={format(data?.unfiltered_total)} description="Visible Vendor Network firms"/>
      <Metric label="Source-reviewed firms" value={format(coverage?.documented)} description="At least one active reviewed claim"/>
      <Metric label="Active evidence records" value={format(coverage?.activeClaims)} description="Across visible firms"/>
      <Metric label="Documentation coverage" value={coverage?.percent==null?"—":coverage.percent.toFixed(2)+"%"} coverage={coverage?.percent}
        description={coverage?format(coverage.documented)+" of "+format(coverage.visible)+" visible firms":"Qualification data not available"}/>
    </div>
    <dl className="cm62-contact-overview">
      <div><dt>No active reviewed evidence</dt><dd>{format(coverage?.unreviewed)}</dd></div>
      <div><dt>Phone + email</dt><dd>{format(summary?.both)}</dd></div>
      <div><dt>At least one contact</dt><dd>{format(summary?.at_least_one)}</dd></div>
      <div><dt>No contact fields</dt><dd>{format(summary?.neither)}</dd></div>
    </dl>
  </section>;
}

function CuratedDirectory(){
  const location=useLocation(),navigate=useNavigate();
  const {user}=useAuth();
  const filters=useMemo(()=>consultantSearch(location.search),[location.search]);
  const draftKey=JSON.stringify([location.key,filters.q]);
  const [draftState,setDraftState]=useState(null);
  const draft=draftState?.key===draftKey?draftState.value:filters.q;
  useEffect(()=>{setDraftState(null);},[draftKey]);
  const setDraft=value=>setDraftState({key:draftKey,value});
  const setFilters=update=>{
    const next=typeof update==="function"?update(filters):update;
    const search=writeConsultantSearch(location.search,next);
    if(search!==location.search)navigate({pathname:location.pathname,search,hash:location.hash},{state:location.state});
    else setRevision(v=>v+1);
  };
  const [revision,setRevision]=useState(0);
  const [read,setRead]=useState(null);
  const key=JSON.stringify([location.key,user?.id,user?.firm_id,filters,revision]);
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
  const data=current?.data,qualification=data?.qualification_summary;
  // No previously loaded results, facet counts or coverage during an outstanding request.
  const qualificationAvailable=qualification?.status==="available";
  const facets=qualificationAvailable?qualification.specialties:null;
  const coverage=qualificationCoverage(data);
  const qualificationFiltered=hasQualificationFilters(filters);
  const resetQualification=()=>setFilters(clearQualificationFilters);
  const clear=()=>{setDraftState(null);setFilters({...initialFilters});};
  function search(event){event.preventDefault();setDraftState(null);setFilters(f=>({...f,q:draft.trim(),offset:0}));}

  return <>
    <DirectoryOverview data={data} coverage={coverage}/>
    <section className="cm62-panel" aria-label="Consultant discovery">
      <div className="cm62-panel-heading">
        <div><h2>Consultant directory</h2><p>Search curated firms and their documented specialties.</p></div>
        <span className={data?"cm62-status cm62-status-reviewed":"cm62-status cm62-status-muted"}>{data?"Directory loaded":current?.error?"Directory unavailable":"Loading"}</span>
      </div>
      <form onSubmit={search} className="cm62-filters" aria-label="Filter consultant directory">
        <label className="cm62-search">Firm name
          <input type="search" value={draft} maxLength={120} onChange={e=>setDraft(e.target.value)} placeholder="Search by firm name"/>
        </label>
        <button className="cm62-button cm62-primary cm62-search-button" type="submit">Search</button>
        <label>Documented specialty
          <select disabled={!facets} value={filters.specialty} onChange={e=>setFilters(f=>({...f,specialty:e.target.value,offset:0}))}>
            <option value="all">All specialties</option>
            {Object.entries(SPECIALTIES).map(([value,label])=><option key={value} value={value}>{label}{facets?" ("+(facets.find(x=>x.key===value)?.count??0)+")":""}</option>)}
          </select>
        </label>
        <label>Professional evidence
          <select disabled={!facets} value={filters.evidence} onChange={e=>setFilters(f=>({...f,evidence:e.target.value,offset:0}))}>
            <option value="all">All profiles</option><option value="documented">Source-reviewed evidence</option><option value="unreviewed">No active reviewed evidence</option>
          </select>
        </label>
        <label>Contact fields
          <select value={filters.contact} onChange={e=>setFilters(f=>({...f,contact:e.target.value,offset:0}))}>
            <option value="all">All profiles</option><option value="complete">Phone and email</option><option value="partial">One contact field</option><option value="missing">Neither field</option>
          </select>
        </label>
        <div className="cm62-filter-actions">
          <button className="cm62-button" type="button" onClick={clear}>Clear filters</button>
          {qualificationFiltered&&<button className="cm62-button" type="button" onClick={resetQualification}>Clear qualification filters</button>}
        </div>
      </form>
      {data&&!qualificationAvailable&&<p className="cm62-notice" role="status">{qualification?.status==="not_deployed"?"Professional evidence is not deployed on this endpoint.":"Professional evidence is unavailable."} Directory contacts remain accessible. Specialty and evidence filters are unavailable.</p>}
      {qualificationAvailable&&qualification.expired_claims>0&&<p className="cm62-notice" role="status">{format(qualification.expired_claims)} reviewed evidence records expired and are withheld.</p>}
      {data?.held_profiles>0&&<p className="cm62-notice" role="status">{format(data.held_profiles)} profiles withheld for directory identity review and excluded from visible-firm metrics.</p>}
      <details className="cm62-method">
        <summary>About source review and directory counts</summary>
        <p>Directory identities and stored contact provenance are reconciled against the curated inventory. Published evidence is reviewed separately from contact information. Professional qualifications, current availability, contact delivery and FEC relationships are not independently verified. The directory is alphabetical, not a quality ranking. Opportunities open the existing source-linked Revenue Pipeline workflow for review before saving.</p>
      </details>
    </section>

    <section className="cm62-results" aria-label="Consultant results" aria-busy={!current}>
      {!current?<div className="cm62-state" role="status"><strong>Loading consultant directory…</strong><p>Checking current directory and qualification information.</p></div>:
        current.error?<div role="alert" className="cm62-state cm62-error">
          <strong>Unable to load consultant directory</strong><p>{current.error}</p>
          {qualificationFiltered&&<p>To try browsing directory contacts without qualification filters, clear only those filters. Your firm search and contact selection will be kept.</p>}
          <button className="cm62-button" type="button" onClick={()=>setRevision(v=>v+1)}>Retry</button>
        </div>:<>
          <div className="cm62-results-heading">
            <h2>Matching consultants</h2>
            <p aria-live="polite">{paginationLabel(data)}</p>
          </div>
          {data.results.length>0?<div className="cm62-card-grid">{data.results.map(row=><ConsultantCard key={row.directory_key} row={row}/>)}</div>:
            <div className="cm62-state"><button className="cm62-button" type="button" onClick={clear}>Clear filters</button></div>}
          <nav className="cm62-pagination" aria-label="Results pagination">
            <button type="button" className="cm62-button" disabled={filters.offset===0} onClick={()=>setFilters(f=>({...f,offset:0}))}>First</button>
            <button type="button" className="cm62-button" disabled={filters.offset===0} onClick={()=>setFilters(f=>({...f,offset:Math.max(0,f.offset-f.limit)}))}>Previous</button>
            <span>{pagePosition(data.offset,data.limit,data.total)}</span>
            <button type="button" className="cm62-button cm62-primary" disabled={!data.has_more||!canAdvance(filters.offset,filters.limit,data.total,CONSULTANT_MAX_OFFSET)} onClick={()=>setFilters(f=>({...f,offset:f.offset+f.limit}))}>Next</button>
          </nav>
        </>}
    </section>
  </>;
}

export default function ConsultantMarketplace(){
  const [legacy,setLegacy]=useState(false);
  const controls=<nav className="cm62-tabs" aria-label="Marketplace directory views">
    <button type="button" aria-pressed={!legacy} onClick={()=>setLegacy(false)}>Curated directory</button>
    <button type="button" aria-pressed={legacy} onClick={()=>setLegacy(true)}>Historical consultant data</button>
  </nav>;
  if(legacy)return <div className="cm62">{controls}<div className="cm62-notice cm62-archive-notice">Historical imported records may include repeated names, non-consultant payees and demo data. This is not the curated firm directory. Existing enrichment tools act on historical records only.</div><ConsultantMarketplaceLegacy/></div>;
  return <div className="cm62"><PageShell eyebrow="Consultant Marketplace" title="Political consulting resources" description="Discover curated consulting firms, explore documented services and open source-linked opportunities.">
    {controls}<CuratedDirectory/>
  </PageShell></div>;
}
