import {vendorEvidenceContext} from '../../lib/vendorEvidenceContext.js';
import {useEffect,useRef,useState} from 'react';
import {api} from '../../services/api';
import SectionCard from '../ui/SectionCard';
import {evidenceMoney,evidenceImageUrl,evidenceZip} from '../../lib/directMailRecoveredEvidence.js';
import {ledgerStatus,ledgerResponse,ledgerFlag,ledgerRecordKey,appendLedgerRows} from '../../lib/vendorLedger.js';
export default function VendorLedgerPanel({initialName='',initialCycle='',embedded=false}={}){
 const initial=vendorEvidenceContext(initialName,initialCycle);
 const [coverage,setCoverage]=useState(null),[coverageError,setCoverageError]=useState(''),[cycle,setCycle]=useState(initial.cycle),[search,setSearch]=useState(initial.name),[query,setQuery]=useState(initial.name),[revision,setRevision]=useState(0);
 const [page,setPage]=useState(null),[rows,setRows]=useState([]),[examined,setExamined]=useState(0),[issues,setIssues]=useState(0),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const epoch=useRef(0),busy=useRef(false);
 useEffect(()=>{const timer=setTimeout(()=>setQuery(search.trim()),300);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{let active=true;setCoverage(null);setCoverageError('');api.get('/consultants/vendor-ledger/coverage',{timeout:15000,skipWorkspaceInjection:true}).then(({data})=>{if(!active)return;if(data?.ok!==true||!Array.isArray(data.cycles))throw Error();setCoverage(data);}).catch(()=>{if(active)setCoverageError('Archive coverage is unavailable. Reload to retry.');});return()=>{active=false;};},[revision]);
 useEffect(()=>{
  const generation=++epoch.current;setRows([]);setPage(null);setExamined(0);setIssues(0);setError('');busy.current=false;setLoading(false);
  if(query.length>100||!query.trim()&&embedded||!coverage?.available||!coverage.cycles.some(row=>String(row.cycle)===cycle))return;
  busy.current=true;setLoading(true);
  api.get('/consultants/vendor-ledger/transactions',{timeout:15000,skipWorkspaceInjection:true,params:{cycle,q:query,limit:25}}).then(({data})=>{const value=ledgerResponse(data);if(epoch.current!==generation)return;setPage(value);setRows(value.records);setExamined(value.examined||0);setIssues(value.issues_count||0);}).catch(()=>{if(epoch.current===generation)setError('Unable to read this archive window. Reload the archive to retry.');}).finally(()=>{if(epoch.current===generation){busy.current=false;setLoading(false);}});
  return()=>{epoch.current++;};
 },[coverage,cycle,query,revision,embedded]);
 async function more(){
  if(busy.current||!page?.next_cursor)return;const generation=epoch.current;busy.current=true;setLoading(true);setError('');
  try{const {data}=await api.get('/consultants/vendor-ledger/transactions',{timeout:15000,skipWorkspaceInjection:true,params:{cycle,q:query,limit:25,cursor:page.next_cursor}});const value=ledgerResponse(data);if(epoch.current!==generation)return;setRows(old=>appendLedgerRows(old,value.records));setPage(value);setExamined(old=>old+(value.examined||0));setIssues(old=>old+(value.issues_count||0));}
  catch{if(epoch.current===generation)setError('Unable to continue this archive. It may have changed; reload to restart.');}
  finally{if(epoch.current===generation){busy.current=false;setLoading(false);}}
 }
 return <SectionCard title={embedded?'Saved vendor transaction evidence':'National vendor archive'} subtitle="Retained FEC Schedule B records. These controls are independent of the consultant and directory filters." right={<button type="button" className="vs-button vs-button-secondary" onClick={()=>setRevision(v=>v+1)}>Reload archive</button>}>
  <p>Collection is partial. Reported payees are not verified firm matches or current clients. Records are not reconciled payments, complete vendor spending, mailing quantities or proof of delivery. No spending totals are calculated here.</p>
  {coverageError?<div role="alert">{coverageError}</div>:!coverage?<div role="status">Loading archive coverage…</div>:!coverage.available?<p>Archive storage is unavailable. Existing consultant and directory information remains available below.</p>:<>
   <div className="vs-grid-2">{coverage.cycles.map(row=><div className="vs-card-muted" style={{padding:12}} key={row.cycle}><strong>{row.cycle} · {ledgerStatus(row.archive_status)}</strong><div>{row.staged_records} retained provider records · {row.pages} pages</div><small>Cutoff: {row.cutoff||'Not assigned'} · Updated: {row.updated_at||'Not reported'}</small><div>{row.hold_status==='held'?'Collection held for review':row.hold_status==='unknown'?'Hold status unavailable':''}{row.collection_error_present?' · Collection error reported':''}</div></div>)}</div>
   {embedded&&!search.trim()?<p role="status">Enter a reported payee name to search saved evidence.</p>:null}
   {search.length>100?<p role="alert">This payee name exceeds the archive search limit of 100 characters. Enter a shorter search explicitly.</p>:null}
   <div style={{display:'flex',gap:12,flexWrap:'wrap',margin:'16px 0'}}><label>Election period <select aria-label="Evidence election period" value={cycle} onChange={e=>setCycle(e.target.value)}>{!coverage.cycles.some(row=>String(row.cycle)===cycle)?<option value={cycle}>{cycle||'Choose a period'} - unavailable</option>:null}{coverage.cycles.map(row=><option key={row.cycle} value={row.cycle}>{row.cycle}</option>)}</select></label><label>Reported payee name <input value={search} maxLength={100} onChange={e=>setSearch(e.target.value)} placeholder="For example, Pivot" /></label></div>
   {!coverage.cycles.some(row=>String(row.cycle)===cycle)?<p>Choose an available election period.</p>:null}
   {error?<div role="alert">{error}</div>:null}
   {loading?<p role="status">Reading a bounded archive window…</p>:null}
   {page?.available===false?<p role="alert">Archive storage is unavailable. Reload the archive to retry.</p>:page?<details open={embedded||undefined}><summary>Browse retained archive records · {rows.length} shown</summary>
    <p role="status">{examined} retained records examined in this browse session. Name search examines at most 250 records per request; continue through windows for more matches. This is not a complete national firm search. Order is by stored record ID, not date or amount.</p>
    {issues>0?<p>{issues} records could not be safely displayed; their original payloads remain retained.</p>:null}
    {!rows.length?<p>No matching records in the inspected windows. This does not establish zero activity.{page.has_more?' Continue to the next window.':''}</p>:null}
    {page.scope_note?<p>{page.scope_note}</p>:null}
    {page.coverage?.hold_status==='held'?<p>Archive records are withheld while this cycle is held for review.</p>:null}
    <div className="vs-grid-2" style={{alignItems:'start'}}>{rows.map(row=><details key={ledgerRecordKey(row)} open={embedded||undefined} className="vs-card-muted" style={{padding:16,minWidth:0,overflowWrap:'anywhere'}}><summary><strong>{row.recipient?.name||'Payee name not reported'}</strong> · {row.date||'Date not reported'} · {evidenceMoney(row.amount)}</summary>
     <p>{row.description||'Purpose not reported'}</p><div>Committee: {row.committee_id}</div><div>Candidate: No verified candidate association supplied by this archive view</div>
     <p>Reported recipient: {[row.recipient?.street_1,row.recipient?.street_2,row.recipient?.city,row.recipient?.state,evidenceZip(row.recipient?.zip)].filter(Boolean).join(', ')||'Address not returned'}{!row.recipient?.street_1?' · Street address not returned':''}</p>
     <div>Transaction ID: {row.transaction_id||'Not reported'}</div><div>Provider sub-ID: {row.sub_id}</div><div>Filing number: {row.file_number||'Not reported'} · Report: {row.report_type||'Not reported'}</div>
     <div>Filing image: {evidenceImageUrl(row.image_number)?<a href={evidenceImageUrl(row.image_number)} target="_blank" rel="noreferrer">{row.image_number}</a>:'Valid image reference not returned'}</div>
     <div>Amendment: {ledgerFlag(row.amendment_indicator)} · {ledgerFlag(row.amendment_indicator_desc)}</div><div>Amended / most recent: {ledgerFlag(row.is_amended)} / {ledgerFlag(row.most_recent)}</div><div>Memo / subtotal: {ledgerFlag(row.memoed)} / {ledgerFlag(row.memoed_subtotal)}</div><small>Filing version and amendment chain not reconciled. Separate provider sub-IDs remain separate observations; they are not certified unique economic payments.</small>
    </details>)}</div>
    {page.has_more?<button type="button" className="vs-button vs-button-secondary" disabled={loading||search.trim()!==query} onClick={more}>Scan next archive window</button>:<p>End of records currently retained in this scan. Collection may still be partial; reload after further collection.</p>}
   </details>:null}
  </>}
 </SectionCard>;
}
