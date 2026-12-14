import {useEffect,useRef,useState} from 'react';
import {api} from '../../services/api';
import {leadEmailDraft,leadEmailOutcome,emailAttemptLabel} from '../../lib/leadEmail.js';
const style={width:'100%',boxSizing:'border-box',minWidth:0};
const errorText=e=>e?.response?.data?.error||e.message||'The email request could not be confirmed. Refresh its status before trying again.';
export default function LeadDeliveryActions({lead,onResult}){
 const id=lead?.id,email=String(lead?.email||''),url='/enterprise-leads/admin/'+id;
 const [busy,setBusy]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[events,setEvents]=useState([]),[historyError,setHistoryError]=useState(''),[compose,setCompose]=useState(false),[draft,setDraft]=useState(()=>leadEmailDraft(lead)),[reviewNote,setReviewNote]=useState('');
 const active=useRef(true),version=useRef(0),inFlight=useRef(false),keys=useRef({});
 const blocked=events.some(e=>['pending','unknown'].includes(e.email_status));
 async function refresh(){if(!id)return;const own=version.current;try{const {data}=await api.get(url+'/email-events');if(active.current&&version.current===own){setEvents(data.events||[]);setHistoryError('');}}catch(e){if(active.current&&version.current===own)setHistoryError(errorText(e));}}
 useEffect(()=>{active.current=true;version.current++;inFlight.current=false;keys.current={};setBusy('');setDraft(leadEmailDraft(lead));setCompose(false);setEvents([]);setError('');setMessage('');refresh();return()=>{active.current=false;version.current++;};},[id,email]);
 async function run(action){
  if(inFlight.current||!id)return;const own=version.current;inFlight.current=true;setBusy(action);setError('');setMessage('');
  try{
   let body={};
   if(action!=='approve'){
    keys.current[action] ||= crypto.randomUUID();body={request_id:keys.current[action]};
    if(action==='email')body={...body,subject:draft.subject,body:draft.body};
   }
   const {data}=await api.post(url+'/'+action,body);if(!active.current||version.current!==own)return;
   const text=action==='approve'?data.message||'Email address approved for signup.':leadEmailOutcome(data);
   setMessage(text);if(data.email_status==='failed')delete keys.current[action];
   onResult?.({...data,message:text});await refresh();
  }catch(e){if(active.current&&version.current===own){setError(errorText(e));await refresh();}}
  finally{if(version.current===own){inFlight.current=false;if(active.current)setBusy('');}}
 }
 async function review(eventId){
  if(inFlight.current||!reviewNote.trim())return;const own=version.current;inFlight.current=true;setBusy('review');setError('');
  try{const {data}=await api.post(url+'/email-events/'+eventId+'/review',{note:reviewNote});if(!active.current||version.current!==own)return;setMessage(data.message);setReviewNote('');keys.current={};await refresh();}
  catch(e){if(active.current&&version.current===own)setError(errorText(e));}finally{if(version.current===own){inFlight.current=false;if(active.current)setBusy('');}}
 }
 if(!lead||!id)return null;
 return <div style={{display:'grid',gap:10,minWidth:0,marginTop:14}}>
  <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
   <button type="button" className="vs-button vs-button-secondary" disabled={Boolean(busy)||!email} onClick={()=>run('approve')}>Approve signup access</button>
   <button type="button" className="vs-button vs-button-secondary" disabled={Boolean(busy)||!email||blocked||Boolean(lead.has_converted_user)} onClick={()=>run('invite')}>{busy==='invite'?'Sending invitation...':'Send invitation'}</button>
   <button type="button" className="vs-button vs-button-secondary" disabled={Boolean(busy)||!email||blocked||Boolean(lead.has_converted_user)} onClick={()=>run('approve-and-invite')}>{busy==='approve-and-invite'?'Approving and sending...':'Approve + Invite'}</button>
   <button type="button" className="vs-button" disabled={Boolean(busy)||!email} onClick={()=>{setCompose(v=>!v);}}>Email Lead</button>
  </div>
  <small>Sender: VoterSpheres &lt;info@voterspheres.org&gt;. Signup approval applies to this lead’s exact email address; it does not add them to your firm’s staff.</small>
  {message?<p role="status">{message}</p>:null}{error?<p role="alert">{error}</p>:null}
  {compose?<form onSubmit={e=>{e.preventDefault();run('email');}} style={{display:'grid',gap:10}}>
   <label>Recipient<input style={style} readOnly value={email}/></label>
   <label>Subject<input style={style} required maxLength={200} disabled={Boolean(busy)} value={draft.subject} onChange={e=>{setDraft(d=>({...d,subject:e.target.value}));}}/></label>
   <label>Message<textarea style={style} required maxLength={20000} rows={8} disabled={Boolean(busy)} value={draft.body} onChange={e=>{setDraft(d=>({...d,body:e.target.value}));}}/></label>
   <button type="submit" className="vs-button" disabled={Boolean(busy)||blocked}>{busy==='email'?'Sending...':'Send from info@voterspheres.org'}</button>
  </form>:null}
  <details><summary>Recent email attempts</summary>
   <button type="button" disabled={Boolean(busy)} onClick={refresh}>Refresh email status</button>
   {historyError?<p role="alert">{historyError}</p>:null}
   {!events.length&&!historyError?<p>No email attempts recorded by this integration yet.</p>:null}
   <ul style={{paddingLeft:20}}>{events.map(event=><li key={event.id} style={{marginTop:10,overflowWrap:'anywhere'}}>
    <strong>{emailAttemptLabel(event.email_status)}</strong> · {event.subject} · {event.recipient_email}
    <div>Attempt #{event.id} · {event.created_at?new Date(event.created_at).toLocaleString():''}{event.provider_message_id?' · Postmark message ID: '+event.provider_message_id:''}{event.error_code?' · '+event.error_code:''}</div>
    {event.review_note?<div>Operator review: {event.review_note}</div>:null}
    {event.email_status==='unknown'?<div>
     <p>Check this attempt in Postmark Activity before allowing a new send. Marking reviewed does not claim delivery.</p>
     <label>Review note<input style={style} maxLength={1000} value={reviewNote} onChange={e=>setReviewNote(e.target.value)}/></label>
     <button type="button" disabled={Boolean(busy)||!reviewNote.trim()} onClick={()=>review(event.id)}>Mark outcome reviewed</button>
    </div>:null}
   </li>)}</ul>
   {events.length===20?<p>Showing the latest 20 attempts.</p>:null}
  </details>
  <button type="button" disabled={Boolean(busy)||blocked} onClick={()=>{keys.current={};setMessage('A new send request is ready. Use a send button above when you want to send another email.');}}>Start another send request</button>
 </div>;
}
