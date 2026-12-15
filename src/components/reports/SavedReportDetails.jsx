import {useEffect,useState} from 'react';
import {api} from '../../services/api';
import {useAuth} from '../../context/AuthContext.jsx';
import {savedReportReference,savedReportHref,validateSavedReport,savedReportPresentation} from '../../lib/savedReportDetails.js';
export default function SavedReportDetails({node}){
 const {user}=useAuth();const ref=savedReportReference(node);
 const identity=JSON.stringify([user?.id,user?.firm_id,ref?.id,ref?.workspace]);
 const [state,setState]=useState({identity:'',loading:true,report:null,error:''}),[revision,setRevision]=useState(0);
 useEffect(()=>{let active=true;setState({identity,loading:true,report:null,error:''});
 if(!ref||!user?.firm_id){setState({identity,loading:false,report:null,error:'A valid saved report and signed-in firm account are required.'});return;}
 api.get('/intelligence-reports/'+ref.id,{skipWorkspaceInjection:true,timeout:30000}).then(response=>{const report=validateSavedReport(response.data,ref,user.firm_id);if(active)setState({identity,loading:false,report,error:''});}).catch(error=>{if(active)setState({identity,loading:false,report:null,error:error.response?.status===404?'This report is no longer available or you do not have access to it.':'Unable to load the saved report. Please retry.'});});
 return()=>{active=false;};
 },[identity,revision]);
 if(state.identity!==identity||state.loading)return <p role="status">Loading saved report content…</p>;
 if(state.error)return <div role="alert"><p>{state.error}</p><button type="button" onClick={()=>setRevision(n=>n+1)}>Retry saved report</button></div>;
 const view=savedReportPresentation(state.report);
 return <section className="pge-saved-report" aria-label="Saved report content"><h4>Saved report findings</h4><p>{view.summary||'No executive summary was saved. The original report text is available below when supplied.'}</p>
 <p className="pge-muted">Saved report date: {view.createdAt&&Number.isFinite(Date.parse(view.createdAt))?new Date(view.createdAt).toLocaleString('en-US',{timeZone:'America/Chicago',dateStyle:'medium',timeStyle:'short'})+' CT':'Not recorded'}. This is saved content, not a newly generated assessment.</p>
 <a href={savedReportHref(ref)}>Open full report →</a>
 <h4>Saved evidence counts</h4>{view.counts.length?<dl className="pge-fields">{view.counts.map((c,i)=><div key={i}><dt>{c.title}</dt><dd>{c.included} included records{c.loaded!==null?` / ${c.loaded} loaded scoped records`:''}</dd></div>)}</dl>:<p>No structured evidence counts were saved for this report.</p>}
 <p className="pge-muted">These count saved evidence rows. They are not dollar totals, unique people or complete activity counts. No totals are recomputed here.</p>
 <h4>Recorded figures</h4>{view.figures.length?<dl className="pge-fields">{view.figures.map((f,i)=><div key={i}><dt>{f.block} · {f.record} · {f.label}</dt><dd>{f.value}</dd></div>)}</dl>:<p>No supported structured numerical fields were saved. Review the original report text for any narrative figures.</p>}
 {view.figuresTruncated&&<p className="pge-muted">Showing the first 12 recorded figures. Open the full report for the remaining saved evidence.</p>}
 {view.limitations.length>0&&<details><summary>Report coverage and limitations</summary><ul>{view.limitations.map((value,i)=><li key={i}>{value}</li>)}</ul></details>}
 <details><summary>Original saved report text</summary>{view.body?<pre>{view.body}</pre>:<p>No report body was supplied.</p>}</details></section>;
}
