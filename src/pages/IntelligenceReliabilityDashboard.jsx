import {useEffect,useState} from "react";
import {api} from "../services/api";
import {validateReliabilityDashboard} from "../lib/politicalSignalReliabilityDashboardRead.mjs";
import "./styles/IntelligenceReliabilityDashboard.css";

const labels={national_elections:"National elections",senate_races:"Senate races",governor_races:"Governor races",campaign_finance:"Campaign finance news",fec_candidate_records:"FEC candidate records",firm:"Firmwide",news:"News ingestion",fec:"FEC ingestion",
 NEWS_MISSING_LINK:"Missing news links",NEWS_MISSING_PUBLICATION_METADATA:"Missing publication metadata",NEWS_UNCLASSIFIED:"Unclassified news",NEWS_MISSING_KEY:"Missing deduplication key",NEWS_WITHOUT_FEED_TAG:"Missing original feed tag",DEDUPE_INDEX_MISSING_OR_INVALID:"Deduplication index missing or invalid",
 no_active_alerts:"No active observed alerts",critical:"Critical",warning:"Warning",no_history:"No ingestion history",running:"Running or interrupted",execution_unconfirmed:"Execution unconfirmed",completed:"Completed",import_complete:"Import complete",no_new_records:"No new records",no_source_rows:"No source rows",no_source_items:"No source items"};
const label=x=>labels[x]??String(x).replace(/_/g," ").toLowerCase().replace(/^./,c=>c.toUpperCase());
const date=v=>v?v.replace("T"," ").replace(/\.\d{3}Z$/," UTC"):"Not recorded";
const fmt=v=>v==null?"Unknown":v.toLocaleString();
const secondary="vs-button vs-button-secondary";
const success=new Set(["completed","no_source_items","import_complete","no_new_records","no_source_rows"]);
const failure=new Set(["source_failed","write_failed","partial_failure","source_or_write_failed","source_unavailable"]);
const tone=x=>success.has(x)?"good":failure.has(x)?"bad":"neutral";
function Heading({children}){return <div className="vs-section-head"><div className="vs-section-title-wrap"><h2 className="vs-section-title">{children}</h2></div></div>;}
function Metric({name,value,detail,tone="neutral"}){return <div className={"ni24-metric ni24-"+tone}><span>{name}</span><strong>{fmt(value)}</strong>{detail&&<small>{detail}</small>}</div>;}
function Badge({kind,children}){return <span className={"ni24-badge ni24-"+kind}>{children}</span>;}
function AlertRow({row,observed,retained}){
 return <article className="ni24-alert"><div className="ni24-alert-heading"><div><strong>{label(row.code)}</strong><small>{label(row.scope)} / {label(row.reason)}</small></div><Badge kind={row.state==="resolved"?"good":row.severity==="critical"?"bad":"warn"}>{row.state==="resolved"?"Stored resolved":label(row.severity)}</Badge></div>
  <dl className="ni24-dl"><div><dt>First detected</dt><dd>{date(row.first_detected_at)}</dd></div><div><dt>Last observed</dt><dd>{date(row.last_observed_at)}</dd></div><div><dt>Activation count</dt><dd>{fmt(row.activation_count)}</dd></div><div><dt>Current assessment</dt><dd>{retained?"Not reassessed":observed?"Condition detected":"Not currently detected"}</dd></div></dl>
 </article>;
}
function RunCard({kind,row}){
 return <article className="ni24-subcard"><h3>{label(kind)}</h3><p>{fmt(row.runs_in_window)} runs{row.history_truncated?" (latest 100)":""}</p><dl className="ni24-dl"><div><dt>Successful</dt><dd>{fmt(row.successful_runs)}</dd></div><div><dt>Failed</dt><dd>{fmt(row.failed_runs)}</dd></div><div><dt>Running / interrupted</dt><dd>{fmt(row.running_or_interrupted)}</dd></div><div><dt>Terminal unconfirmed</dt><dd>{fmt(row.unconfirmed_terminal_runs)}</dd></div></dl></article>;
}
function SourceCard({s}){
 return <article className="ni24-subcard"><div className="ni24-alert-heading"><h3>{label(s.source_id)}</h3><Badge kind={tone(s.latest_status)}>{label(s.latest_status)}</Badge></div>
 <dl className="ni24-dl"><div><dt>Confirmed successful attempts</dt><dd>{fmt(s.successful_attempts)}</dd></div><div><dt>Confirmed failures</dt><dd>{fmt(s.failed_attempts)}</dd></div><div><dt>Unconfirmed runs</dt><dd>{fmt(s.unconfirmed_runs)}</dd></div><div><dt>Consecutive failures</dt><dd>{s.failure_streak_lower_bound?"At least ":""}{fmt(s.consecutive_failures)}</dd></div><div><dt>Recovery events in window</dt><dd>{fmt(s.recovery_events_in_window)}</dd></div><div><dt>Last confirmed success</dt><dd>{date(s.last_success_at)}</dd></div><div><dt>Last confirmed failure</dt><dd>{date(s.last_failure_at)}</dd></div></dl></article>;
}
export default function IntelligenceReliabilityDashboard({onBack}){
 const [generation,refresh]=useState(0),[response,setResponse]=useState(null),[filter,setFilter]=useState("active");
 useEffect(()=>{
  let current=true;const controller=new AbortController();
  (async()=>{try{
   const data=validateReliabilityDashboard(await api.politicalSignalReliability(controller.signal));
   if(current)setResponse({generation,data});
  }catch(e){
   if(current&&!controller.signal.aborted)setResponse({generation,error:[401,403].includes(e?.response?.status)?"Reliability monitoring requires firm administrator access and both intelligence permissions.":e?.response?.status===429?"A reliability read is already in progress. Please try again shortly.":"Reliability data is unavailable. Refresh and try again."});
  }})();
  return()=>{current=false;controller.abort();};
 },[generation]);
 const active=response?.generation===generation?response:null,d=active?.data;
 const stored=d?.stored_state,projected=d?.projected_state;
 const activeKeys=new Set(d?.active_conditions.map(x=>x.alert_key)??[]);
 const unknown=new Set(d?.unknown_conditions??[]);
 const rows=d?.alerts.filter(a=>filter==="all"||filter===a.state).sort((a,b)=>(a.state===b.state?0:a.state==="active"?-1:1)||(a.severity===b.severity?0:a.severity==="critical"?-1:1)||a.alert_key.localeCompare(b.alert_key))??[];
 const pending=d?.active_conditions.filter(c=>!d.alerts.some(a=>a.alert_key===c.alert_key&&a.state==="active"&&a.severity===c.severity&&a.reason===c.reason))??[];
 const clears=d?.alerts.filter(a=>a.state==="active"&&!activeKeys.has(a.alert_key)&&!unknown.has(a.alert_key))??[];
 return <section className="ni24" aria-label="Intelligence reliability dashboard">
  <header className="vs-section-card ni24-header">
   <div><h2>Intelligence Reliability Dashboard</h2><p>Firmwide ingestion outcomes, stored alerts and current read-only assessment.</p></div>
   <div className="ni24-actions"><button className={secondary} onClick={onBack}>Back to intelligence</button><button className="vs-button vs-button-primary" disabled={!active} onClick={()=>refresh(n=>n+1)}>Refresh reliability</button></div>
  </header>
  {!active?<p role="status">Loading reliability assessment...</p>:active.error?<div className="vs-section-card" role="alert">{active.error}</div>:<>
   <section className="vs-section-card ni24-panel">
    <div className="ni24-alert-heading"><Heading>Operational health</Heading><Badge kind={d.health==="critical"?"bad":d.health==="warning"?"warn":"neutral"}>{label(d.health)}</Badge></div>
    <p className="ni24-muted">Current assessment: {date(d.as_of)}. Stored alert state is shown separately; refreshing does not save or resolve alerts.</p>
    <div className="ni24-grid"><Metric name="Current active conditions" value={projected.active} detail="Projected alert state"/><Metric name="Current critical" value={projected.critical} tone={projected.critical?"bad":"neutral"}/><Metric name="Current warnings" value={projected.warning} tone={projected.warning?"warn":"neutral"}/><Metric name="Stored active alerts" value={stored.active}/><Metric name="Stored resolved alerts" value={stored.resolved}/><Metric name="Conditions not reassessed" value={d.unknown_conditions.length} detail="Includes live RSS conditions"/></div>
    <p className="ni24-notice">Live RSS availability and publisher content were not checked. A successful import is not a verified source freshness result. Scheduled cron execution is not independently verified by this dashboard.</p>
   </section>
   <section className="vs-section-card ni24-panel"><Heading>Stored signal inventory</Heading>
    <div className="ni24-grid"><Metric name="Recorded signals" value={d.inventory.total}/><Metric name="Recorded news" value={d.inventory.news}/><Metric name="FEC / fundraising observations" value={d.inventory.fec_or_fundraising}/><Metric name="News recorded in 72 hours" value={d.inventory.news_recorded_72h}/><Metric name="Source groups" value={d.inventory.source_groups}/><Metric name="Deduplication index" value={d.inventory.dedupe_index_verified?"Verified":"Missing / invalid"} tone={d.inventory.dedupe_index_verified?"good":"bad"}/></div>
   </section>
   <section className="vs-section-card ni24-panel"><Heading>Persistent alert state</Heading>
    <div className="ni24-filter"><label>Show alerts <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="active">Active</option><option value="resolved">Resolved</option><option value="all">All</option></select></label><small>{fmt(rows.length)} of {fmt(d.alerts.length)} stored alert records</small></div>
    {!rows.length?<p>No stored alerts match this filter.</p>:rows.map(row=><AlertRow key={row.alert_key} row={row} observed={activeKeys.has(row.alert_key)} retained={unknown.has(row.alert_key)}/>)}
    {(pending.length>0||clears.length>0)&&<div className="ni24-notice"><strong>Current assessment differs from stored state</strong><ul>{pending.map(x=><li key={x.alert_key}>{label(x.alert_key.split(":")[0])} / {label(x.alert_key.split(":")[1])}: detected ({label(x.severity)}); not yet recorded in this state.</li>)}{clears.map(x=><li key={x.alert_key}>{label(x.code)} / {label(x.scope)}: no longer detected; stored alert is still active.</li>)}</ul></div>}
   </section>
   <section className="vs-section-card ni24-panel"><Heading>Ingestion history</Heading><p className="ni24-muted">Up to {d.run_window_per_kind} most recent runs per kind. History begins with NI.2.2. An interrupted run is not automatically a failed run.</p><div className="ni24-grid ni24-run-grid">{["news","fec"].map(k=><RunCard key={k} kind={k} row={d.runs[k]}/>)}</div></section>
   <section className="vs-section-card ni24-panel"><Heading>Source ingestion reliability</Heading><p className="ni24-muted">Confirmed attempts and recovery events in the bounded ingestion window. Current policy: {d.policy.consecutive_failures_critical} consecutive failures for critical escalation; {d.policy.confirmed_success_max_age_hours} hours maximum age for confirmed success.</p><div className="ni24-grid ni24-source-grid">{d.sources.map(s=><SourceCard key={s.source_id} s={s}/>)}</div></section>
   <p className="ni24-muted">Inventory, ingestion history and alerts are separate read-only snapshots. They may change independently. Monitoring neither starts an import nor sends notifications.</p>
  </>}
 </section>;
}
