import {useEffect,useState} from 'react';
import {api} from '../services/api';
import {useAuth} from '../context/AuthContext.jsx';
import PageShell from '../components/ui/PageShell';
import SectionCard from '../components/ui/SectionCard';
import {rankingsForCycle} from '../lib/powerRankingsCycle.js';
const electionCycles = ['2026', '2028', '2030', '2032'];
const money=v=>v===null||v===undefined?'Not reported':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(Number(v));
function FecCandidateLink({id,cycle}){
 const displayId=typeof id==='string'?id.trim():'';
 const candidateId=displayId.toUpperCase();
 if(!/^[HSP]\d[A-Z0-9]{7}$/.test(candidateId))return <span>{displayId||'Not provided'}</span>;
 const filingCycle=String(cycle??'');
 const query=electionCycles.includes(filingCycle)?`cycle=${filingCycle}&tab=filings`:'tab=filings';
 return <a href={`https://www.fec.gov/data/candidate/${candidateId}/?${query}`} target="_blank" rel="noopener noreferrer" title="View official FEC candidate filings (opens in a new tab)" aria-label={`View official FEC filings for ${candidateId} (opens in a new tab)`} style={{color:'var(--vs-accent, #0176d3)',textDecoration:'underline',fontWeight:600}}>{displayId}</a>;
}
export default function PowerRankings(){const {user}=useAuth();return <Rankings key={`${user?.id}:${user?.firm_id}`} user={user}/>;}
function Rankings({user}){const [rows,setRows]=useState([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0),[cycle,setCycle]=useState('2026');
 useEffect(()=>{let active=true;setRows([]);setLoading(true);setError('');if(!user?.firm_id){setError('Sign in with a firm account to view rankings.');setLoading(false);return;}api.get('/intelligence/rankings',{params:{cycle},timeout:30000,skipWorkspaceInjection:true}).then(r=>{const data=rankingsForCycle(r.data,cycle);if(active)setRows(data);}).catch(e=>{if(active){setRows([]);setError(e.response?.data?.error||e.message||'Rankings are unavailable.');}}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[user?.id,user?.firm_id,revision,cycle]);
 return <PageShell title="Power Rankings" description="Public FEC candidate fundraising rankings. These national public records are shared political research, separate from your firm’s clients and operational activity.">
  <div style={{marginBottom:16}}><label htmlFor="rankings-election-cycle">Election cycle </label><select id="rankings-election-cycle" value={cycle} onChange={e=>{setRows([]);setError('');setLoading(true);setCycle(e.target.value);}}>{electionCycles.map(year=><option key={year} value={year}>{year}</option>)}</select><p>Future cycles show recorded filings only. Selecting a year does not import data or generate projections.</p></div>
  {error?<p role="alert" className="vs-banner">{error}</p>:null}
  <SectionCard title="Public candidate financial rankings" subtitle="Ordered by reported receipts. Fundraising rank is not a win probability, influence rating or endorsement." right={<button className="vs-button vs-button-secondary" type="button" disabled={loading} onClick={()=>setRevision(v=>v+1)}>Refresh rankings</button>}>
   {loading?<p role="status">Loading {cycle} public rankings…</p>:error?null:!rows.length?<p>No recorded fundraising data for the {cycle} election cycle. No sample campaigns have been substituted.</p>:<div className="vs-grid-2">{rows.map(r=><article key={r.id} className="vs-card-muted" style={{padding:16,minWidth:0,overflowWrap:'anywhere'}}><h3>#{r.rank} {r.name}</h3><p>{r.state} · {r.office} · {r.party}<br/>FEC ID: <FecCandidateLink id={r.id} cycle={cycle}/> · Cycle: {r.cycle||'Not provided'}</p><p>Reported receipts: {money(r.receipts)}<br/>Reported cash on hand: {money(r.cash)}</p><small>{r.source} · Coverage through {r.coverage?String(r.coverage).slice(0,10):'not provided'}</small></article>)}</div>}
  </SectionCard>
 </PageShell>;
}
