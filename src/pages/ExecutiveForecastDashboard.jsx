import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../services/api';
import {useAuth} from '../context/AuthContext.jsx';
import {canAccessRoute} from '../lib/entitlements.js';
import {hasAllPermissions,PERMISSIONS} from '../lib/permissions.js';
import {normalizeForecastEvidence,sourceCount,reportedPercent,evidenceDate} from '../lib/forecastEvidence.js';
import PageShell from '../components/ui/PageShell';
import SectionCard from '../components/ui/SectionCard';
import StatCard from '../components/ui/StatCard';
const grid={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,220px),1fr))',gap:14};
const forecastKeys=['predictions','relationships','coalitions'];
function ForecastTerminal({auth}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[reload,setReload]=useState(0);
 useEffect(()=>{
  let active=true;const controller=new AbortController();setData(null);setError('');setLoading(true);
  api.get('/influence/forecast/evidence',{skipWorkspaceInjection:true,signal:controller.signal,timeout:15000})
   .then(({data})=>{if(active)setData(normalizeForecastEvidence(data,auth.user.firm_id));})
   .catch(error=>{if(active)setError(error.response?.status===401?'Your sign-in has expired. Sign in again.':error.response?.status===404?'The firm forecast evidence API is not deployed yet.':error.response?.data?.error||error.message||'Forecast evidence is temporarily unavailable.');})
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;controller.abort();};
 },[auth.user.id,auth.user.firm_id,reload]);
 const sources=data?.sources||[],operational=sources.filter(s=>!forecastKeys.includes(s.key)),forecasts=sources.filter(s=>forecastKeys.includes(s.key));
 const accessible=(path,permission)=>canAccessRoute({...auth,pathname:path})&&hasAllPermissions(auth.user,[permission]);
 return <PageShell eyebrow="Research" title="Executive Forecast Terminal" description="Review your firm’s saved evidence and any safely scoped forecast records. Saved activity counts are not election probabilities.">
  <SectionCard title="Firm forecast evidence" subtitle="Firm-wide view. These counts do not follow a selected workspace or election cycle.">
   <button type="button" disabled={loading} onClick={()=>setReload(n=>n+1)}>{loading?'Loading evidence…':'Refresh evidence'}</button>
   {loading?<p role="status">Loading firm-owned records…</p>:null}
   {error?<p role="alert">{error}</p>:null}
   {data?<>
    <p role="status">Data coverage: {data.availability}. Forecast coverage: {data.forecast_availability}.</p>
    {sources.some(s=>s.status==='unscoped')?<p>Some legacy sources do not identify a firm. Their records remain withheld to protect client boundaries.</p>:null}
    <p>Retrieved {evidenceDate(data.retrieved_at)}. This is the response retrieval time, not the date every source was updated.</p>
   </>:null}
  </SectionCard>
  {data?<>
   <SectionCard title="Your firm’s saved activity" subtitle="Actual record counts from readable firm-owned sources. A task, report or opportunity is not a forecast. Task lists are counted separately because they may overlap.">
    <div style={grid}>{operational.map(source=><StatCard key={source.key} label={source.label} value={sourceCount(source)} subtext={source.status==='available'?'Saved records in your firm':source.note}/>)}</div>
   </SectionCard>
   <SectionCard title="Saved forecast records" subtitle="Only records with direct firm ownership are eligible. No sample forecasts, calculated readiness, risk or momentum percentages are substituted.">
    <div style={grid}>{forecasts.map(source=><StatCard key={source.key} label={source.label} value={sourceCount(source)} subtext={source.status==='available'?'Saved records in your firm':source.note}/>)}</div>
    {data.forecast_availability==='unavailable'?<p>No readable firm-owned forecast source is available. Your firm activity above remains useful evidence, but it does not establish an election forecast or a win probability.</p>:null}
    {forecasts.map(source=><div key={source.key} style={{marginTop:18}}>
     <h3>{source.label}</h3>
     {source.status!=='available'?<p>{source.note}</p>:source.count===0?<p>This source was read successfully and contains no eligible records for your firm.</p>:<>
      <p>Showing {source.records.length} of {source.count.toLocaleString()} saved records. Stored model outputs are shown as supplied; their methodology and calibration are not independently verified.</p>
      {source.records.map((record,index)=><details key={record.kind+':'+record.id+':'+index} style={{padding:'10px 0',borderBottom:'1px solid var(--vs-border,#34445b)'}}>
       <summary>{record.title}{record.state?' · '+record.state:''}</summary>
       <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{record.detail||'No saved explanation was supplied.'}</p>
       <dl><dt>Reported model probability</dt><dd>{reportedPercent(record.reported_probability)}</dd><dt>Reported confidence</dt><dd>{reportedPercent(record.reported_confidence)}</dd><dt>Saved calculation date</dt><dd>{evidenceDate(record.calculated_at)}</dd><dt>Model version</dt><dd>{record.model_version||'Not recorded'}</dd><dt>Status</dt><dd>{record.status||'Not recorded'}</dd></dl>
       <p>{source.label} · Record {record.id}. This is a saved model output, not an independently validated election win probability.</p>
      </details>)}
      {source.has_more?<p>The response includes the latest 50 records from this source. The count covers all matching saved rows; the displayed list is limited.</p>:null}
     </>}
    </div>)}
   </SectionCard>
   <SectionCard title="Source availability" subtitle="Unavailable and unscoped sources are not confirmed empty. Counts exclude explicitly marked demo and sample records, but do not independently verify source accuracy.">
    {sources.map(source=><details key={source.key}><summary>{source.label}: {source.status}</summary><p>{source.note}</p></details>)}
    <p>{data.policy}</p>
   </SectionCard>
  </>:null}
  <SectionCard title="Continue your research">
   <nav aria-label="Forecast research and follow-up" style={{display:'flex',gap:18,flexWrap:'wrap'}}>
    {[['/executive-polling-intelligence','Review polling',PERMISSIONS.VIEW_COMMAND_CENTER],['/political-intelligence','Explore supporting records',PERMISSIONS.VIEW_COMMAND_CENTER],['/revenue-pipeline','Review opportunities',PERMISSIONS.VIEW_COMMAND_CENTER],['/command-center','Open assigned work',PERMISSIONS.VIEW_COMMAND_CENTER]].filter(([path,,permission])=>accessible(path,permission)).map(([path,label])=><Link key={path} to={path}>{label}</Link>)}
   </nav>
   <p>This page reads existing evidence. Refreshing does not import data, calculate predictions or change saved records.</p>
  </SectionCard>
 </PageShell>;
}
export default function ExecutiveForecastDashboard(){
 const auth=useAuth();
 if(!auth.user?.id||!auth.user?.firm_id)return <PageShell title="Executive Forecast Terminal"><p>Sign in with a firm account to review forecast evidence.</p></PageShell>;
 return <ForecastTerminal key={`${auth.user.id}:${auth.user.firm_id}`} auth={auth}/>;
}
