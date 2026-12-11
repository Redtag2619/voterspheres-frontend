import {useEffect,useMemo,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api} from '../services/api';
import {useWorkspace} from '../context/WorkspaceContext.jsx';
import PageShell from '../components/ui/PageShell';
import SectionCard from '../components/ui/SectionCard';
import {campaignId,campaignLink,campaignOverviewResponse,campaignChanges,safeEvidenceUrl,latestCampaignRequest} from '../lib/campaignOverview.js';

const due=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value:when(value);
const when=value=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('en-US',{timeZone:'America/Chicago',dateStyle:'medium',timeStyle:'short'}):'Date not supplied';
function Source({url,children='View source'}) {const href=safeEvidenceUrl(url);return href?<a href={href} target="_blank" rel="noopener noreferrer">{children}</a>:null;}
function Rows({rows,render,showAll=false}) {const [all,setAll]=useState(false);return <>{(all||showAll?rows:rows.slice(0,5)).map(render)}{rows.length>5&&<button type="button" className="vs-button vs-button-secondary" onClick={()=>setAll(!all)}>{all?'Show fewer':`Show all ${rows.length} loaded records`}</button>}</>;}
function Coverage({part,label}) {return <p className="co-muted" role="status">{part.status==='unavailable'?`${label} could not be loaded. Retry using Refresh overview.`:`${part.loaded} ${label.toLowerCase()} loaded${part.truncated?' (display limit reached; more records exist)':''}.`}</p>;}
function reveal(anchor) {const node=document.getElementById(anchor);if(node){if(node.tagName==='DETAILS')node.open=true;node.scrollIntoView({block:'center',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});(node.querySelector('summary')||node).focus();}}
export default function CampaignOverview() {
  const [params,setParams]=useSearchParams();
  const {workspaces,activeWorkspaceId,setActiveWorkspaceId,loadingWorkspaces,workspaceError}=useWorkspace();
  const explicit=params.has('workspace_id'),requested=campaignId(params.get('workspace_id'));
  const id=explicit?requested:campaignId(activeWorkspaceId);
  const selected=workspaces.find(w=>String(w.id)===id);
  const [state,setState]=useState({id:'',status:'idle',data:null,error:''});
  const [refresh,setRefresh]=useState(0),[days,setDays]=useState('7'),[revealAnchor,setRevealAnchor]=useState('');
  useEffect(()=>{if(revealAnchor)reveal(revealAnchor);},[revealAnchor]);
  const gate=useRef(null);if(!gate.current)gate.current=latestCampaignRequest();
  const synchronizedScope=useRef(null);
  useEffect(()=>{
    if(!selected||loadingWorkspaces||workspaceError)return;
    const urlScope=params.get('workspace_id'),prior=synchronizedScope.current;
    if(!prior||prior.urlScope!==urlScope){
      synchronizedScope.current={urlScope,active:id};
      if(String(activeWorkspaceId)!==id)setActiveWorkspaceId(id);
    } else if(String(activeWorkspaceId)!==prior.active&&workspaces.some(w=>String(w.id)===String(activeWorkspaceId))){
      synchronizedScope.current={urlScope:String(activeWorkspaceId),active:String(activeWorkspaceId)};
      gate.current.invalidate();setParams({workspace_id:String(activeWorkspaceId)});
    }
  },[id,Boolean(selected),activeWorkspaceId,loadingWorkspaces,workspaceError,setActiveWorkspaceId,setParams,params,workspaces]);
  useEffect(()=>{
    gate.current.invalidate();
    if(!id||!selected||loadingWorkspaces||workspaceError)return;
    setState({id,status:'loading',data:null,error:''});
    gate.current.run(async()=>{const r=await api.get('/executive-workspace/campaign-overview',{params:{workspace_id:id},skipWorkspaceInjection:true});return campaignOverviewResponse(r.data,id);},
      data=>setState({id,status:'ready',data,error:''}),error=>setState({id,status:'error',data:null,error:error?.response?.data?.error||error.message||'Unable to load overview.'}));
    return()=>gate.current.invalidate();
  },[id,Boolean(selected),loadingWorkspaces,workspaceError,refresh]);
  const data=state.id===id&&selected&&!workspaceError&&state.status==='ready'?state.data:null;
  const changes=useMemo(()=>campaignChanges(data?.changes||[],days),[data,days]);
  function choose(value){gate.current.invalidate();setActiveWorkspaceId(value);setParams({workspace_id:value});setDays('7');setRevealAnchor('');}
  const links=data?{workspace:campaignLink('/campaign-workspace/'+id,id),tasks:campaignLink('/command-center',id,{source:'campaign-overview'})+'#command-execution-section',reports:campaignLink('/intelligence-reports',id),crm:campaignLink('/campaign-crm',id),signals:campaignLink('/signal-matching',id)}:{};
  return <PageShell eyebrow="Campaign workflow" title="Campaign Overview" description="One campaign, its recorded updates, supporting evidence, open work and latest report.">
    <style>{`
      .campaign-overview{display:grid;gap:18px;min-width:0}.co-toolbar,.co-links{display:flex;gap:12px;flex-wrap:wrap;align-items:center}
      .co-toolbar label{display:grid;gap:6px}.co-toolbar select{max-width:100%;min-height:42px;background:var(--vs-bg-secondary,#101b30);color:var(--vs-text,#e2e8f0);border:1px solid #64748b;border-radius:9px;padding:8px}
      .co-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;align-items:start}.co-grid>*{min-width:0}.co-item{padding:14px 0;border-bottom:1px solid rgba(148,163,184,.22);overflow-wrap:anywhere;min-width:0}.co-item summary{cursor:pointer;line-height:1.6}.co-item p{white-space:pre-wrap;line-height:1.6}.co-muted{color:var(--vs-text-muted,#b8c4d4);font-size:13px;line-height:1.6}.campaign-overview a{color:#60a5fa;text-decoration:underline;text-underline-offset:3px}.co-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.co-stats div{border:1px solid rgba(148,163,184,.24);border-radius:12px;padding:16px}.co-stats strong{display:block;font-size:26px}.co-alert{border-left:3px solid #fbbf24;padding:12px;line-height:1.6}.co-item:target{outline:2px solid #60a5fa;outline-offset:4px}.co-item a:focus-visible,.campaign-overview button:focus-visible,.campaign-overview select:focus-visible{outline:2px solid #fbbf24;outline-offset:4px}
      @media(max-width:850px){.co-grid{grid-template-columns:1fr}.co-toolbar{align-items:stretch}.co-toolbar label{width:100%}}
    `}</style>
    <div className="campaign-overview">
      <div className="co-toolbar"><label>Selected campaign<select value={selected?id:''} onChange={e=>choose(e.target.value)} disabled={loadingWorkspaces||Boolean(workspaceError)}><option value="" disabled>Select a campaign</option>{workspaces.map(w=><option key={w.id} value={String(w.id)}>{w.name}{w.cycle?` · ${w.cycle}`:''}</option>)}</select></label><button type="button" className="vs-button vs-button-secondary" onClick={()=>setRefresh(n=>n+1)} disabled={!selected||state.status==='loading'}>Refresh overview</button><Link to="/workspaces">Manage campaigns</Link></div>
      {loadingWorkspaces?<p role="status">Loading your campaigns…</p>:workspaceError?<p role="alert">{workspaceError}</p>:!selected?<p role="status">{explicit?'This campaign is not available in your workspace list. Select an available campaign above.':'Choose a campaign to see its overview. Create one under Manage campaigns if needed.'}</p>:null}
      {selected&&state.id===id&&state.status==='error'&&<p role="alert" className="co-alert">{state.error}</p>}
      {selected&&!data&&!workspaceError&&state.status!=='error'&&<p role="status">Loading selected campaign…</p>}
      {data&&<>
        <SectionCard title={data.workspace.name} subtitle={[data.workspace.candidate_name,data.workspace.state,data.workspace.office,data.workspace.cycle].filter(Boolean).join(' · ')}>
          <p className="co-muted">Overview fetched {when(data.fetched_at)} Central Time. Source dates are shown on each record.</p>
          <div className="co-links"><Link to={links.workspace}>Campaign workspace</Link><Link to={links.tasks}>Command Center</Link><Link to={links.crm}>Campaign CRM</Link><Link to={links.signals}>Signal matching</Link><Link to={links.reports}>Campaign reports</Link></div>
        </SectionCard>
        <div className="co-stats"><div><strong>{data.collections.tasks.status==='available'?`${data.open_tasks.length}${data.collections.tasks.truncated?'+':''}`:'Unavailable'}</strong>Open tasks loaded</div><div><strong>{data.collections.signals.status==='available'?`${data.signals.length}${data.collections.signals.truncated?'+':''}`:'Unavailable'}</strong>Assigned signals loaded</div><div><strong>{data.collections.reports.status==='unavailable'?'Unavailable':data.latest_report?'Available':'None saved'}</strong>Campaign report</div></div>
        <div className="co-grid">
          <SectionCard title="Important changes" subtitle="Recent recorded updates, newest first. Priority and severity are shown as stored; no new risk score is calculated.">
            <label>Recorded within <select value={days} onChange={e=>setDays(e.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="all">All loaded dates</option></select></label>
            <p className="co-muted">Includes open-task updates, stored signals and CRM activities. This is not a before/after change log. Undated records remain in their sections.</p>
            {data.collections.activity.truncated&&<p className="co-muted">Activity display limit reached; more recorded activities exist.</p>}
            {['tasks','signals','activity'].filter(k=>data.collections[k].status==='unavailable').map(k=><p key={k} className="co-alert">{k} unavailable; this list is incomplete.</p>)}
            {!changes.length?<p>No dated updates found in this window among available records. This does not establish that no campaign activity occurred.</p>:<Rows key={`${id}-${days}`} rows={changes} render={r=><article className="co-item" key={r.key}><strong>{r.title}</strong><p className="co-muted">{when(r.date)} CT · {r.reason}</p>{r.detail&&<p>{r.detail}</p>}{r.anchor?<a href={`#${r.anchor}`} onClick={e=>{e.preventDefault();setRevealAnchor('');queueMicrotask(()=>setRevealAnchor(r.anchor));}}>Review {r.kind==='task'?'task':'supporting evidence'}</a>:<Link to={links.crm}>Open Campaign CRM</Link>}</article>}/>}
          </SectionCard>
          <SectionCard title="Open tasks" subtitle="Explicitly assigned to this workspace. Ordered by most recent update; expand for ownership, due date and source.">
            <Coverage part={data.collections.tasks} label="Open tasks"/>
            {data.collections.tasks.status==='available'&&!data.open_tasks.length&&<p>No open tasks were found for this campaign.</p>}
            <Rows key={id} showAll={revealAnchor.startsWith('task-')} rows={data.open_tasks} render={r=><details className="co-item" id={`task-${r.id}`} key={r.id}><summary><strong>{r.title}</strong> · {r.priority||'Priority not supplied'} · {r.status||'Status not supplied'}</summary><p>{r.description||'No description supplied.'}</p><p>Owner: {r.owner||'Not supplied'}<br/>Due: {due(r.due_date)}<br/>Updated: {when(r.updated_at||r.created_at)} CT<br/>Source: {r.source||'Not supplied'} · Task #{r.id}</p><Source url={r.source_url}/><p><Link to={campaignLink('/command-center',id,{source:'campaign-overview',task_id:r.id})+'#command-execution-section'}>Manage this task in Command Center</Link></p></details>}/>
          </SectionCard>
          <SectionCard title="Supporting evidence" subtitle="Stored campaign signals and their available source links. Assignment to a workspace does not verify the underlying claim or entity identity.">
            <Coverage part={data.collections.signals} label="Signals"/>
            {data.collections.signals.status==='available'&&!data.signals.length&&<p>No signals are explicitly assigned to this campaign. Use Signal matching to review coverage.</p>}
            <Rows key={id} showAll={revealAnchor.startsWith('evidence-')} rows={data.signals} render={r=><details className="co-item" id={`evidence-${r.id}`} key={r.id}><summary><strong>{r.title}</strong> · {r.severity||'Severity not supplied'}</summary><p>{r.summary||'No summary supplied.'}</p><p className="co-muted">Signal #{r.id} · {r.signal_type||'Type not supplied'}<br/>{r.source||'Source not supplied'} · {when(r.updated_at||r.created_at)} CT</p><p className="co-alert">{r.identity_status}</p><div className="co-links"><Source url={r.source_url}/><Source url={r.filing_url}>View FEC filing image</Source></div>{!safeEvidenceUrl(r.source_url)&&!safeEvidenceUrl(r.filing_url)&&<p>External evidence link not supplied.</p>}<p><Link to={links.signals}>Review signal matching</Link></p></details>}/>
          </SectionCard>
          <SectionCard title="Latest campaign report" subtitle="The newest saved report explicitly assigned to this workspace; a firmwide report is not substituted.">
            {data.collections.reports.status==='unavailable'?<Coverage part={data.collections.reports} label="Reports"/>:data.latest_report?<><h4>{data.latest_report.title}</h4><p className="co-muted">{data.latest_report.report_type?.replaceAll('_',' ')} · {when(data.latest_report.created_at)} CT</p><p>{data.latest_report.executive_summary||'No executive summary supplied.'}</p><Link to={campaignLink('/intelligence-reports',id,{report_id:data.latest_report.id})}>Open this report</Link></>:<p>No report is saved for this campaign yet.</p>}
            <p><Link to={links.reports}>Generate or browse campaign reports</Link></p>
          </SectionCard>
        </div><p className="co-muted">{data.coverage}</p>
      </>}
    </div>
  </PageShell>;
}
