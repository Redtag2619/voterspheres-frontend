import VendorContactLinks from '../components/vendors/VendorContactLinks.jsx';
import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {api} from '../services/api';
import {useAuth} from '../context/AuthContext.jsx';
import PageShell from '../components/ui/PageShell';
import SectionCard from '../components/ui/SectionCard';
import {stages,safeEvidenceUrl,displayValue,opportunityTaskUrl} from '../lib/opportunityWorkflow.js';

import {savedOpportunityProgress,stageGuidance} from '../lib/researchOpportunityJourney.js';

import {stageDraftFrom,selectOpportunityStage,stageDraftPayload} from '../lib/opportunityStageDrafts.js';

const base='/revenue-pipeline/opportunities';
const message=e=>e.response?.data?.error||e.message||'Opportunity request failed.';
const control={width:'100%',minWidth:0,boxSizing:'border-box'};
function Source({source,label}) {
  if(!source)return <p>Source information unavailable. The last reviewed copy is retained below.</p>;
  return <SectionCard title={label} subtitle={source.name}>
    {['vendor','vendor_payee','consultant','directory'].includes(source.reference.kind)?<VendorContactLinks vendor={source.fields}/>:null}
    <p>{source.reference.kind} · Record {source.reference.key}</p>
    <div style={{display:'flex',gap:14,flexWrap:'wrap'}}>{(source.links||[]).map(link=>safeEvidenceUrl(link.url)?<a key={link.url} href={safeEvidenceUrl(link.url)} style={{color:'#3b82f6',fontWeight:700,textDecoration:'underline'}} target={link.url.startsWith('/')?undefined:'_blank'} rel="noreferrer">{link.label}</a>:null)}</div>
    <details><summary>Contact, campaign and source information</summary><dl>{Object.entries(source.fields||{}).map(([field,value])=><div key={field} style={{marginTop:10,overflowWrap:'anywhere'}}><dt style={{fontWeight:700}}>{field.replaceAll('_',' ')}</dt><dd style={{marginLeft:0,whiteSpace:'pre-wrap'}}>{displayValue(value)}</dd></div>)}</dl></details>
    <p>Saved filing evidence: {source.evidence?.status||'not linked'}{source.evidence?.cutoff?' · Snapshot through '+source.evidence.cutoff:''}</p>
    {source.evidence?.note?<p>{source.evidence.note}</p>:null}
    {(source.evidence?.records||[]).map(record=><details key={record.version_id}><summary>{record.fields?.recipient_name||'Reported payee'} · {record.fields?.disbursement_date||'Filing details'}</summary>
      {safeEvidenceUrl(record.filing_url)?<a href={record.filing_url} target="_blank" rel="noreferrer" style={{color:'#3b82f6',fontWeight:700}}>View FEC filing image</a>:<p>Filing image unavailable.</p>}
      <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>Source version: {record.version_id}{'\n'}{JSON.stringify(record.fields,null,2)}</pre>
    </details>)}
    {source.evidence?.has_more?<p>Showing five saved provider versions. Open the linked research page for the evidence browser.</p>:null}
    <p style={{color:'var(--vs-text-muted)',fontSize:12}}>{source.evidence?.policy||source.policy}</p>
  </SectionCard>;
}
export default function OpportunityWorkspace(){
  const {id}=useParams(),[params]=useSearchParams(),navigate=useNavigate(),{user}=useAuth();
  const creating=id==='new',kind=params.get('kind'),key=params.get('key');
  const [data,setData]=useState(null),[options,setOptions]=useState({owners:[],workspaces:[]}),[form,setForm]=useState({title:'',stage:'lead',owner_user_id:'',notes:'',next_step:'',workspace_id:''});
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[dirty,setDirty]=useState(false),[reload,setReload]=useState(0),[taskTitle,setTaskTitle]=useState('');
  const request=useRef(0),taskRequest=useRef(null);
  useEffect(()=>{
    const version=++request.current;let active=true;
    setLoading(true);setData(null);setError('');setDirty(false);setNotice('');setTaskTitle('');taskRequest.current=null;
    Promise.all([api.get(base+'/options'),creating?api.get(base+'/preview',{params:{kind,key}}):api.get(base+'/'+id)])
      .then(([o,r])=>{if(!active)return;setOptions(o.data);setData(r.data);setForm(creating?{title:r.data.name,stage:'lead',owner_user_id:String(user?.id||''),notes:'',next_step:'',workspace_id:''}:stageDraftFrom(r.data.opportunity));})
      .catch(e=>{if(active)setError(message(e));}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;if(request.current===version)request.current++;};
  },[id,creating,kind,key,reload,user?.id]);
  const scopeReady=Boolean(data&&(creating?data.reference?.kind===kind&&data.reference?.key===key:String(data.opportunity?.deal_id)===id));
  const stageNotesReady=options.stage_notes_version===1&&(creating||data?.stage_notes_version===1);
  const editable=scopeReady&&stageNotesReady&&(creating||Boolean(data?.can_edit));
  const change=(field,value)=>{setForm(f=>field==='stage'?selectOpportunityStage(f,value):({...f,[field]:value}));if(field==='stage'){setTaskTitle('');taskRequest.current=null;}setDirty(true);};
  async function save(event,review=false){
    event?.preventDefault();if(busy||!editable||loading)return;
    const version=request.current;setBusy(true);setError('');setNotice('');
    try{
      const fields=stageDraftPayload(form);
      const payload=creating?{...fields,kind,key,source_hash:data.hash}:{...fields,revision:data.opportunity.revision,...(review?{review_source_hash:data.current_source?.hash}:{})};
      const response=creating?await api.post(base,payload):await api.put(base+'/'+id,payload);
      if(version!==request.current)return;
      if(creating)navigate(base+'/'+response.data.deal_id,{replace:true});
      else{setDirty(false);setReload(n=>n+1);}
    }catch(e){if(version===request.current)setError(message(e));}
    finally{setBusy(false);}
  }
  async function task(){
    if(busy||!editable||loading)return;const version=request.current;setBusy(true);setError('');
    taskRequest.current ||= crypto.randomUUID();
    try{
      const r=await api.post(base+'/'+id+'/tasks',{title:taskTitle||form.next_step,request_id:taskRequest.current});
      if(version!==request.current)return;
      const {data:latest}=await api.get(base+'/'+id);
      if(version!==request.current)return;
      setData(latest);setForm(stageDraftFrom(latest.opportunity));setTaskTitle('');taskRequest.current=null;setNotice('Follow-up task #'+r.data.task_id+' is available in Command Center.');
    }catch(e){if(version===request.current)setError(message(e));}finally{setBusy(false);}
  }
  return <PageShell eyebrow="Revenue Pipeline" title={creating?'Create opportunity':data?.opportunity?.title||'Opportunity workspace'} description="Research, owner updates and follow-up in one place.">
    <Link to="/revenue-pipeline">Back to Revenue Pipeline</Link>
    {error?<div className="vs-banner" role="alert">{error}</div>:null}{notice?<p role="status">{notice}</p>:null}
    {loading||data&&!scopeReady?<p role="status">Loading opportunity information...</p>:data?<div className="vs-stack">
      <SectionCard title={creating?'Review and create':'Your next actions'} subtitle="Progress below reflects saved information only.">
        {creating?<p>Review the attached research below. Choose an owner, add a next step and save to create or open the linked opportunity.</p>:<>
          <ul className="vs-journey-progress">{savedOpportunityProgress(data).map(step=><li key={step.label}>{step.done?'✓':'○'} {step.label}: {step.done?'Recorded':'Not recorded'}</li>)}</ul>
          <p><strong>Saved stage: {data.opportunity.stage}.</strong> {stageGuidance[data.opportunity.stage]||'Review the opportunity and save your next action.'}</p>
          <p>Won and Lost record your business outcome; they do not verify research, complete tasks or record payment.</p>
        </>}
        <nav aria-label="Opportunity actions" style={{display:'flex',flexWrap:'wrap',gap:16}}>
          <a href="#opportunity-owner">Owner and stage</a><a href="#opportunity-notes">Notes and next step</a>
          {!creating?<a href="#opportunity-tasks">Follow-up tasks</a>:null}
        </nav>
        {!creating&&dirty?<p role="status">The form has unsaved changes. Save before relying on the progress above.</p>:null}
      </SectionCard>
      <SectionCard title={creating?'Opportunity setup':'Owner workspace'} subtitle="Notes and next steps are saved separately for each stage. Switching stages keeps your drafts until you save or reload.">
        {!stageNotesReady?<p role="alert">Stage-specific notes require the updated backend. Reload after deployment; editing is disabled to protect existing notes.</p>:null}
        <form onSubmit={save} style={{display:'grid',gap:14}}>
          <fieldset id="opportunity-owner" disabled={!editable||busy} style={{border:0,padding:0,minWidth:0,display:'grid',gap:14}}>
            <label>Opportunity title<input style={control} required maxLength={300} value={form.title} onChange={e=>change('title',e.target.value)}/></label>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,220px),1fr))',gap:14}}>
              <label>Stage<select style={control} value={form.stage} onChange={e=>change('stage',e.target.value)}>{stages.map(stage=><option key={stage} value={stage}>{stage}</option>)}</select></label>
              <label>Owner<select style={control} required value={form.owner_user_id} onChange={e=>change('owner_user_id',e.target.value)}><option value="">Select owner</option>{!options.owners.some(o=>String(o.id)===form.owner_user_id)&&form.owner_user_id?<option value={form.owner_user_id}>Previous owner #{form.owner_user_id} (inactive)</option>:null}{options.owners.map(o=><option key={o.id} value={o.id}>{[o.first_name,o.last_name].filter(Boolean).join(' ')||o.email}</option>)}</select></label>
              {creating?<label>Campaign workspace<select style={control} value={form.workspace_id} onChange={e=>change('workspace_id',e.target.value)}><option value="">Firmwide</option>{options.workspaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>:null}
            </div>
            <label id="opportunity-notes">Next step for {form.stage}<input style={control} maxLength={2000} value={form.next_step} onChange={e=>change('next_step',e.target.value)}/></label>
            <label>Notes for {form.stage}<textarea style={control} rows={7} maxLength={20000} value={form.notes} onChange={e=>change('notes',e.target.value)}/></label>
            <button type="submit" className="vs-button" disabled={busy}>{busy?'Saving...':creating?'Create or open existing opportunity':'Save owner updates'}</button>
          </fieldset>
          {stageNotesReady&&!editable?<p>Only the owner or a firm administrator can edit this opportunity.</p>:null}
          {dirty?<p role="status">You have unsaved edits.</p>:null}
        </form>
        {!creating?<button type="button" disabled={busy} onClick={()=>setReload(n=>n+1)}>{dirty?'Reload and discard unsaved edits':'Check for source updates'}</button>:null}
      </SectionCard>
      {!creating?<SectionCard title="New source information" subtitle="Compared with the last reviewed copy. Checking source updates never replaces your notes or stage.">
        {data.source_status!=='available'?<p role="status">Source {data.source_status}. The last reviewed source remains available below.</p>:data.changes.length?<><p>{data.changes.length} source fields changed.</p>{data.changes.map(c=><details key={c.field}><summary>{c.field.replaceAll('_',' ')}</summary><p>Last reviewed</p><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{displayValue(c.before)}</pre><p>Latest</p><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{displayValue(c.after)}</pre></details>)}<button type="button" disabled={!editable||busy||dirty} onClick={e=>save(e,true)}>Mark latest source reviewed</button>{dirty?<p>Save owner updates before marking source changes reviewed.</p>:null}</>:<p>No changes in the linked source since the last review. This does not establish complete coverage.</p>}
      </SectionCard>:null}
      {!creating?<SectionCard title="Saved notes by stage" subtitle="Saved entries only. Existing legacy notes belong to the stage saved when this feature was installed; earlier history cannot be reconstructed.">
        {stages.map(stage=>{const entry=data.opportunity.stage_notes?.[stage];return entry?<details key={stage}><summary>{stage}{stage===data.opportunity.stage?' · Current saved stage':''}</summary><p>Next step: {entry.next_step||'Not recorded'}</p><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{entry.notes||'No notes recorded.'}</p></details>:null;})}
      </SectionCard>:null}
      <Source source={creating?data:data.current_source} label={creating?'Information to attach':'Latest linked research'}/>
      {!creating?<><details><summary>Last reviewed source copy</summary><Source source={data.opportunity.reviewed_source} label="Last reviewed information"/></details>
        <SectionCard title="Follow-up tasks" subtitle="Tasks stay connected to this opportunity and open in the existing Command Center.">
          <label id="opportunity-tasks">New follow-up task<input style={control} value={taskTitle} onChange={e=>{setTaskTitle(e.target.value);taskRequest.current=null;}} maxLength={500} placeholder={form.next_step||'Enter next action'}/></label>
          <button type="button" disabled={!editable||busy||dirty||!(taskTitle||form.next_step).trim()} onClick={task}>Create follow-up task</button>
          {!data.tasks.length?<p>No linked tasks yet.</p>:<ul>{data.tasks.map(t=><li key={t.id}>{t.title} · {t.status} · {t.priority} · <Link to={opportunityTaskUrl(t)}>{t.workspace_id?'Open task':'Open Command Center'}</Link></li>)}</ul>}
          {data.tasks_truncated?<p>Showing the latest 100 tasks.</p>:null}
        </SectionCard>
      </>:null}
      <p style={{fontSize:12,color:'var(--vs-text-muted)'}}>{data.policy}</p>
    </div>:<button type="button" onClick={()=>setReload(n=>n+1)}>Retry</button>}
  </PageShell>;
}
