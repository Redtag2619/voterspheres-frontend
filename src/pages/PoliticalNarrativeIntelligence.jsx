import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { pagePosition } from "../lib/directoryNavigationSR132.mjs";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../services/api";
import PageShell from "../components/ui/PageShell";
import { STATES, TYPES, DIRECTIONS, SEVERITIES, EMPTY_FILTERS, directoryParams, validateDirectory, safeLink, displayText, shownRange, importMessage } from "../lib/politicalSignalDirectoryRead.mjs";
import IntelligenceReliabilityDashboard from "./IntelligenceReliabilityDashboard.jsx";
import "./styles/PoliticalNarrativeIntelligence.css";

const fmt = n => n.toLocaleString();
const label = s => String(s || "Unknown").replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
const typeLabel = s => s === "acceptance_test" ? "Acceptance test (historical)" : s === "fec" ? "FEC observations" : s === "mailops" ? "Mail operations" : label(s);
const initialForm = {title:"",summary:"",signal_type:"general",source:"Manual",state:"",county:"",severity:"medium",url:""};
const manualTypes = TYPES.filter(x=>x!=="news");
const button = "vs-button vs-button-secondary";
const primaryButton = "vs-button vs-button-primary";
function PanelHeading({children}){
 return <div className="vs-section-head"><div className="vs-section-title-wrap"><h2 className="vs-section-title">{children}</h2></div></div>;
}
function SelectField({label: field, value, options, onChange, all = "All", required = false}){
 return <label className="ni13-field">{field}<select value={value} onChange={e=>onChange(e.target.value)} required={required}>
 {all !== null && <option value="">{all}</option>}
 {options.map(o=>{const [v,t]=Array.isArray(o)?o:[o,label(o)];return <option key={v} value={v}>{t}</option>;})}
 </select></label>;
}
function Metric({name,value,detail}){
 return <div className="ni13-metric"><span>{name}</span><strong>{fmt(value)}</strong>{detail&&<small>{detail}</small>}</div>;
}
function Signal({row,news}){
 const url=safeLink(row.url);
 return <article className="ni13-signal">
  <div className="ni13-signal-head"><span>{typeLabel(row.signal_type)} / {displayText(row.source)||"Source not supplied"}</span><span className={"ni13-severity ni13-"+row.severity}>{label(row.severity)} severity</span></div>
  <h3>{displayText(row.title)||"Untitled signal"}</h3>
  {displayText(row.summary)&&displayText(row.summary)!==displayText(row.title)&&<p>{displayText(row.summary)}</p>}
  {row.text_truncated&&<small>Stored text shortened for this view.</small>}
  <dl className="ni13-meta"><div><dt>Location</dt><dd>{[row.state,row.county].map(displayText).filter(Boolean).join(", ")||"Not specified"}</dd></div>
  <div><dt>Observed (stored)</dt><dd>{row.observed_at||"Unknown"}</dd></div>
  <div><dt>Recorded (stored)</dt><dd>{row.recorded_at||"Unknown"}</dd></div>
  {news&&<><div><dt>Keyword label</dt><dd>{label(row.narrative_classification)}</dd></div><div><dt>Published (UTC)</dt><dd>{row.published_at?row.published_at.replace("T"," ").replace(".000Z",""):"Unknown"}</dd></div></>}
  {row.signal_score!=null&&<div><dt>Stored signal score</dt><dd>{row.signal_score}</dd></div>}
  </dl>
  <div>{url?<a className="ni13-source-link" href={url} target="_blank" rel="noopener noreferrer">View original source</a>:<small>No usable source link supplied.</small>}</div>
 </article>;
}
function Directory({scope}){
 const news=scope==="news";
 const [reliability,setReliability]=useState(false);
 const [draft,setDraft]=useState({...EMPTY_FILTERS}), [filters,setFilters]=useState({...EMPTY_FILTERS});
 const [limit,setLimit]=useState(50),[offset,setOffset]=useState(0),[generation,refresh]=useState(0);
 const params=directoryParams(filters,limit,offset,scope);
 const requestKey=JSON.stringify([scope,params,generation]);
 const [response,setResponse]=useState(null);
 const [form,setForm]=useState(initialForm), [busy,setBusy]=useState(false), [notice,setNotice]=useState("");
 const inFlight=useRef(false), alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  let current=true;const controller=new AbortController();
  const load=async()=>{
   try{
    const raw=await (news?api.newsNarrativeDirectory(params,controller.signal):api.politicalSignalDirectory(params,controller.signal));
    const data=validateDirectory(raw,scope,params);
    if(current)setResponse({key:requestKey,data});
   }catch(e){
    if(current&&!controller.signal.aborted)setResponse({key:requestKey,error:[401,403].includes(e?.response?.status)?"Access to this view is not available.":"Unable to load the intelligence directory. Refresh and try again."});
   }
  };
  load();return()=>{current=false;controller.abort();};
 },[requestKey]);
 const active=response?.key===requestKey?response:null,data=active?.data,cap=data?.capabilities,p=data?.pagination,s=data?.summary;
 const reliabilityAllowed=Boolean(cap?.all_signals&&cap?.news_narratives&&cap?.import_news);
 const reliabilityVisible=reliability&&reliabilityAllowed;
 const change=(k,v)=>setDraft(old=>({...old,[k]:v}));
 const apply=e=>{e.preventDefault();setFilters({...draft});setOffset(0);refresh(n=>n+1);};
 const reset=()=>{setDraft({...EMPTY_FILTERS});setFilters({...EMPTY_FILTERS});setOffset(0);refresh(n=>n+1);};
 const changeForm=(k,v)=>setForm(old=>({...old,[k]:v}));
 async function mutate(kind,e){
  e?.preventDefault();
  if(inFlight.current||!(kind==="manual"?cap?.manual_signal:cap?.import_news))return;
  if(kind==="manual"&&!manualTypes.includes(form.signal_type)){setNotice("Choose a manual non-news signal type.");return;}
  if(kind==="manual"&&form.url&&!safeLink(form.url)){setNotice("Enter a valid HTTP or HTTPS source URL.");return;}
  inFlight.current=true;setBusy(true);setNotice("");
  try{
   if(kind==="manual"){
    const result=await api.createPoliticalSignal({...form,title:form.title.trim(),summary:form.summary.trim()});
    if(!alive.current)return;
    if(result?.ok!==true||!result.signal)throw new Error("unconfirmed");
    setNotice(news?"Manual signal saved. View it under All signals.":"Signal saved.");setForm(initialForm);
   }else{
    const result=await api.ingestNewsNarrative({limit:25});
    if(!alive.current)return;
    setNotice(importMessage(result));
   }
  }catch(e){
   if(!alive.current)return;
   setNotice(kind==="manual"?"Save could not be confirmed. Refresh before retrying.":importMessage(e?.response?.data));
  }finally{
   inFlight.current=false;
   if(alive.current){setBusy(false);setOffset(0);refresh(n=>n+1);}
  }
 }
 return <PageShell title="Political & Narrative Intelligence" description="Review recorded political signals, public news sources, and stored classifications in one workspace." actions={reliabilityVisible?null:<button type="button" className={button+" ni141-refresh"} onClick={()=>refresh(n=>n+1)}>Refresh intelligence</button>}>
 <div className="ni13">
  <nav className="ni13-tabs" aria-label="Intelligence views">
   {(scope==="all"||cap?.all_signals)&&<Link to="/political-signals" aria-current={!news&&!reliabilityVisible?"page":undefined} onClick={()=>setReliability(false)}>All signals</Link>}
   {(news||cap?.news_narratives)&&<Link to="/narrative-intelligence" aria-current={news&&!reliabilityVisible?"page":undefined} onClick={()=>setReliability(false)}>News & narratives</Link>}
   {reliabilityAllowed&&<button type="button" className={button+" ni24-tab"} aria-pressed={reliabilityVisible} disabled={busy} onClick={()=>setReliability(v=>!v)}>Reliability dashboard</button>}
  </nav>
  {reliabilityVisible?<IntelligenceReliabilityDashboard onBack={()=>setReliability(false)}/>:<>
  {notice&&<p className="ni13-notice" role="status">{notice}</p>}
  {active?.error?<div className="vs-section-card ni13-panel" role="alert">{active.error} <button type="button" className={button} onClick={reset}>Reset filters and retry</button></div>:!data?<p role="status">Loading intelligence...</p>:<>
   <section className="ni13-metrics" aria-label="Full scope inventory" data-tour="ni14-inventory">
    <Metric name={news?"Recorded news items":"Recorded signals"} value={s.total} detail="All records in this view"/>
    {!news&&<><Metric name="News items" value={s.news}/><Metric name="Other signal types" value={s.non_news}/><Metric name="FEC / fundraising" value={s.fec_or_fundraising} detail="Observations, not verified totals"/></>}
    <Metric name="High or critical severity" value={s.high+s.critical}/>
    <Metric name="Source groups" value={data.coverage.total_sources} detail="Grouped by recorded source"/>
   </section>
   {news&&<section className="vs-section-card ni13-panel" data-tour="ni14-classifications"><PanelHeading>Stored news classifications</PanelHeading><p>Automated keyword labels, not independently verified sentiment or public opinion.</p><div className="ni13-metrics ni13-labels">{DIRECTIONS.map(k=><Metric key={k} name={label(k)} value={s[k]}/>)}</div></section>}
   <details className="vs-section-card ni13-panel"><summary>Recorded source coverage ({fmt(data.coverage.total_sources)} source groups)</summary><p>Full view, not limited by filters. Latest recorded observations are shown as stored; source availability has not been rechecked. Records without an observation timestamp: {fmt(s.missing_observed)}.</p>
    {data.coverage.truncated&&<p>Showing the 25 largest source groups.</p>}
    <div className="ni13-source-list">{data.coverage.sources.map((r,i)=><div key={i}><strong>{displayText(r.source)||"Unspecified source"}</strong><span>{fmt(r.records)} records</span><small>Latest observation: {r.latest_observed_at||"Unknown"}</small></div>)}</div>
   </details>
   <section className="vs-section-card ni13-panel" data-tour="ni14-directory"><PanelHeading>{news?"News & narrative records":"Political signal directory"}</PanelHeading>
    <form onSubmit={apply} className="ni13-filter">
     <label className="ni13-field">Search records<input value={draft.q} maxLength={120} onChange={e=>change("q",e.target.value)} placeholder="Title, summary, location"/></label>
     <SelectField label="State" value={draft.state} options={[...STATES.map(x=>[x,x]),["UNKNOWN","Not specified"]]} onChange={v=>change("state",v)}/>
     {!news&&<SelectField label="Signal type" value={draft.type} options={[...TYPES,"other"].map(x=>[x,typeLabel(x)])} onChange={v=>change("type",v)}/>}
     <SelectField label="Severity" value={draft.severity} options={SEVERITIES} onChange={v=>change("severity",v)}/>
     {news&&<SelectField label="Keyword label" value={draft.direction} options={DIRECTIONS} onChange={v=>change("direction",v)}/>}
     <label className="ni13-field">Source<input value={draft.source} maxLength={120} onChange={e=>change("source",e.target.value)}/></label>
     <label className="ni13-field">Observed from<input type="date" min="1900-01-01" max={draft.to||"2100-12-31"} value={draft.from} onChange={e=>change("from",e.target.value)}/></label>
     <label className="ni13-field">Observed through<input type="date" min={draft.from||"1900-01-01"} max="2100-12-31" value={draft.to} onChange={e=>change("to",e.target.value)}/></label>
     <div className="ni13-form-actions"><button className={primaryButton} type="submit">Apply filters</button><button type="button" className={button} onClick={reset}>Clear</button></div>
    </form>
    <div className="ni13-results-head"><p role="status">Showing {shownRange(p)} of {fmt(p.total_matching)} matching records / {fmt(s.total)} total in this view</p><SelectField label="Per page" value={String(limit)} options={["25","50","100"]} all={null} onChange={v=>{setLimit(Number(v));setOffset(0);}}/></div>
    <div className="ni13-list">{data.results.map(row=><Signal key={row.id} row={row} news={news}/>)}</div>
    {!data.results.length&&<p>{p.total_matching?"No records on this page. Return to an earlier page.":"No records match the current filters."}</p>}
    <div className="ni13-pagination"><div><button type="button" className={button} disabled={!p.has_previous||busy} onClick={()=>setOffset(0)}>First</button><button type="button" className={button} disabled={!p.has_previous||busy} onClick={()=>setOffset(Math.max(0,offset-limit))}>Previous</button><button type="button" className={button} disabled={!p.has_next||busy} onClick={()=>setOffset(offset+limit)}>Next</button></div><small>{pagePosition(offset,limit,p.total_matching)}</small></div>
   </section>
   {(cap.manual_signal||cap.import_news)&&<section className="vs-section-card ni13-panel"><PanelHeading>Signal intake</PanelHeading>
    {cap.import_news&&<div className="ni13-import"><p>Retrieve current items from the configured public RSS sources. This can create new stored signals.</p><button type="button" className={primaryButton} disabled={busy} onClick={()=>mutate("import")}>Import public news</button></div>}
    {cap.manual_signal&&<details><summary>Add a manual signal</summary><p>Manual observations appear under All signals. Use the public news import for sourced news.</p><form className="ni13-filter ni13-manual" onSubmit={e=>mutate("manual",e)}>
     <label className="ni13-field ni13-wide">Title<input required maxLength={500} value={form.title} onChange={e=>changeForm("title",e.target.value)}/></label>
     <label className="ni13-field ni13-wide">Summary<textarea rows={4} maxLength={2500} value={form.summary} onChange={e=>changeForm("summary",e.target.value)}/></label>
     <SelectField label="Signal type" value={form.signal_type} options={manualTypes.map(x=>[x,typeLabel(x)])} all={null} onChange={v=>changeForm("signal_type",v)}/>
     <SelectField label="Severity" value={form.severity} options={SEVERITIES.slice(0,4)} all={null} onChange={v=>changeForm("severity",v)}/>
     <label className="ni13-field">Source<input maxLength={160} value={form.source} onChange={e=>changeForm("source",e.target.value)}/></label>
     <SelectField label="State" value={form.state} options={STATES.map(x=>[x,x])} all="Not specified" onChange={v=>{changeForm("state",v);changeForm("county","");}}/>
     <label className="ni13-field">County / parish<input maxLength={120} value={form.county} onChange={e=>changeForm("county",e.target.value)}/></label>
     <label className="ni13-field">Source URL (optional)<input type="url" maxLength={4096} value={form.url} onChange={e=>changeForm("url",e.target.value)}/></label>
     <button className={primaryButton} disabled={busy||!form.title.trim()} type="submit">Save signal</button>
    </form></details>}
   </section>}
   {cap.narrative_workflows&&<section className="vs-section-card ni13-panel ni13-workflows"><PanelHeading>Existing workflows</PanelHeading><div className="ni13-workflow-links"><Link to="/signal-matching">Workspace signal matching</Link><Link to="/narrative-response">Narrative response records</Link></div></section>}
  </>}
  </>}
 </div></PageShell>;
}
export default function PoliticalNarrativeIntelligence({scope}){
 const {user,token,loading}=useAuth();
 if(loading)return <p role="status">Loading account...</p>;
 if(!user||!token)return <p>Sign in to view intelligence.</p>;
 return <Directory key={JSON.stringify([scope,user.id,user.firm_id,token])} scope={scope}/>;
}
