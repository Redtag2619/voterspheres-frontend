import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { rankingsSearch, writeRankingsSearch, pagePosition, canAdvance, RANKINGS_MAX_OFFSET } from "../lib/directoryNavigationSR132.mjs";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext.jsx";
import PageShell from "../components/ui/PageShell";
import SectionCard from "../components/ui/SectionCard";
import {
  electionCycles, pageSizes, emptyFilters, buildDirectoryQuery, fecFilingsUrl, readDirectoryPage
} from "../lib/publicPowerRankingsDirectory.mjs";

const money = value => value === null || value === undefined || value === "" || !Number.isFinite(Number(value))
  ? "Not reported"
  : new Intl.NumberFormat("en-US", {style:"currency", currency:"USD", maximumFractionDigits:0}).format(Number(value));

function FecCandidateLink({ id, cycle }) {
  const href = fecFilingsUrl(id, cycle);
  return href ? <a href={href} target="_blank" rel="noopener noreferrer"
    title="View official FEC candidate filings (opens in a new tab)"
    aria-label={`View official FEC filings for ${id} (opens in a new tab)`}
    style={{color:"var(--vs-accent, #0176d3)", textDecoration:"underline", fontWeight:600}}>{id}</a>
    : <span>{id || "Not provided"}</span>;
}

export default function PowerRankings() {
  const {user} = useAuth();
  return <Rankings key={`${user?.id}:${user?.firm_id}`} user={user}/>;
}
function Rankings({user}) {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => rankingsSearch(location.search), [location.search]);
  const {cycle, limit, offset, q, state, office, party} = params;
  const appliedKey = JSON.stringify([q,state,office,party]);
  const applied = useMemo(() => ({q,state,office,party}), [appliedKey]);
  const [draftState,setDraftState] = useState(null);
  const draftKey = JSON.stringify([location.key,appliedKey]);
  const draft = draftState?.key === draftKey ? draftState.value : applied;
  useEffect(() => { setDraftState(null); }, [draftKey]);
  const [revision, setRevision] = useState(0);
  const [response, setResponse] = useState(null);
  const requestKey = JSON.stringify([location.key,user?.id,user?.firm_id,params,revision]);
  const current = response?.key === requestKey ? response : null;
  const page = current?.page || null;
  const error = !cycle ? "This link requests an unsupported election cycle. Choose a supported year." :
    !user?.firm_id ? "Sign in with a firm account to view rankings." : current?.error || "";
  const loading = Boolean(cycle && user?.firm_id && !current);

  useEffect(() => {
    if (!cycle || !user?.firm_id) return;
    let active = true;
    const controller = new AbortController();
    api.get("/intelligence/rankings/directory", {
      params, timeout:30000, skipWorkspaceInjection:true, signal:controller.signal
    }).then(response => {
      if (active) setResponse({key:requestKey,page:readDirectoryPage(response.data, params)});
    }).catch(err => {
      if (active && !controller.signal.aborted) setResponse({key:requestKey,error:err.response?.data?.error || err.message || "Rankings are unavailable."});
    });
    return () => { active = false; controller.abort(); };
  }, [requestKey]);

  function update(next) {
    const search = writeRankingsSearch(location.search,next);
    if (search !== location.search) navigate({pathname:location.pathname,search,hash:location.hash},{state:location.state});
    else setRevision(value=>value+1);
  }
  function changeCycle(event) {
    if (electionCycles.includes(event.target.value) && event.target.value !== cycle)
      update({...params,cycle:event.target.value,offset:0});
  }
  function changeSize(event) {
    const next = Number(event.target.value);
    if (pageSizes.includes(next) && next !== limit) update({...params,limit:next,offset:0});
  }
  function changeDraft(key,value) { setDraftState({key:draftKey,value:{...draft,[key]:value}}); }
  function applyFilters(event) {
    event.preventDefault();
    setDraftState(null);
    update(buildDirectoryQuery(cycle,limit,0,draft));
  }
  function resetFilters() { setDraftState(null);update({...params,...emptyFilters,offset:0}); }
  function jump(nextOffset) {
    if (loading || nextOffset < 0 || nextOffset > RANKINGS_MAX_OFFSET || nextOffset === offset) return;
    update({...params,offset:nextOffset});
  }
  const rows = page?.rows || [];
  const first = rows.length ? offset + 1 : 0;
  const last = rows.length ? offset + rows.length : 0;
  const field = {display:"grid", gap:6, minWidth:0, flex:"1 1 150px"};
  const control = {minWidth:0, width:"100%"};
  return <PageShell title="Power Rankings" description="Public FEC candidate fundraising rankings. These national public records are separate from client and operational activity within your firm.">
    <SectionCard title="Search national candidate rankings" subtitle="Choose an election cycle and search recorded FEC financial data. Filters preserve national ranking positions.">
      <div style={{display:"flex", gap:12, flexWrap:"wrap", marginBottom:14}}>
        <label style={field}>Election cycle
          <select id="rankings-election-cycle" value={cycle} onChange={changeCycle} style={control}>
            {!cycle && <option value="" disabled>Choose election cycle</option>}
            {electionCycles.map(year => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
        <label style={field}>Results per page
          <select value={limit} onChange={changeSize} style={control}>
            {pageSizes.map(size => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>
      <form onSubmit={applyFilters} style={{display:"flex", gap:12, alignItems:"end", flexWrap:"wrap"}}>
        <label style={{...field, flex:"2 1 210px"}}>Candidate name or FEC ID
          <input value={draft.q} maxLength={100} onChange={event=>changeDraft("q", event.target.value)} placeholder="Search candidates" style={control}/>
        </label>
        <label style={field}>State
          <input value={draft.state} maxLength={2} pattern="[A-Za-z]{2}" onChange={event=>changeDraft("state", event.target.value.toUpperCase())} placeholder="All states (e.g. LA)" style={control}/>
        </label>
        <label style={field}>Office
          <input value={draft.office} maxLength={60} onChange={event=>changeDraft("office", event.target.value)} placeholder="All offices" style={control}/>
        </label>
        <label style={field}>Party
          <input value={draft.party} maxLength={60} onChange={event=>changeDraft("party", event.target.value)} placeholder="All parties" style={control}/>
        </label>
        <button type="submit" className="vs-button vs-button-primary">Search</button>
        <button type="button" className="vs-button vs-button-secondary" onClick={resetFilters}>Clear filters</button>
      </form>
      <small>Future cycles show recorded filings only. Selecting a year does not import data or generate projections.</small>
    </SectionCard>
    {error && <p role="alert" className="vs-banner">{error}</p>}
    <SectionCard title="Public candidate financial rankings"
      subtitle="Ordered by reported receipts, then cash on hand. Fundraising rank is not a win probability, influence rating or endorsement."
      right={<button className="vs-button vs-button-secondary" type="button" disabled={loading || !cycle}
        onClick={()=>setRevision(value=>value+1)}>Refresh rankings</button>}>
      {loading ? <p role="status">Loading {cycle} public rankings...</p> : error ? null : page && <>
        <p role="status" aria-live="polite">
          {rows.length ? `Showing ${first.toLocaleString()}\u2013${last.toLocaleString()} of ${page.totalMatches.toLocaleString()} matching candidates`
          : `${page.totalMatches.toLocaleString()} matching candidates`} &middot; {page.totalNational.toLocaleString()} candidates with recorded financial data for this cycle
        </p>
        {!rows.length ? <p>{page.totalMatches
          ? "No records on this page. Return to the first page or refresh the search."
          : "No recorded fundraising data matches the selected cycle and filters. No sample campaigns have been substituted."}</p>
          : <div className="vs-grid-2">{rows.map(row =>
            <article key={row.id} className="vs-card-muted" style={{padding:16, minWidth:0, overflowWrap:"anywhere"}}>
              <h3>#{row.rank} {row.name}</h3>
              <p>{row.state || "N/A"} &middot; {row.office || "N/A"} &middot; {row.party || "N/A"}<br/>
                FEC ID: <FecCandidateLink id={row.id} cycle={cycle}/> &middot; Cycle: {row.cycle}</p>
              <p>Reported receipts: {money(row.receipts)}<br/>Reported cash on hand: {money(row.cash)}</p>
              <small>{row.source} &middot; Coverage through {row.coverage ? String(row.coverage).slice(0,10) : "not provided"}</small>
            </article>)}</div>}
        <nav aria-label="Rankings pagination"
  style={{display:"flex", gap:8, flexWrap:"wrap", alignItems:"flex-start", justifyContent:"center", marginTop:16}}>

  <button type="button" className="vs-button vs-button-secondary"
    onClick={()=>jump(0)}
    disabled={offset===0}>First</button>

  <div style={{display:"flex", flexDirection:"column", alignItems:"center", gap:6}}>
    <button type="button" className="vs-button vs-button-secondary"
      onClick={()=>jump(Math.max(0,offset-limit))}
      disabled={offset===0}>Previous</button>

    <span style={{fontSize:12, color:"var(--vs-text-muted)", textAlign:"center"}}>
      {pagePosition(offset,limit,page.totalMatches)}
    </span>
  </div>

  <button type="button" className="vs-button vs-button-secondary"
    onClick={()=>jump(offset+limit)}
    disabled={!canAdvance(offset,limit,page.totalMatches,RANKINGS_MAX_OFFSET)}>Next</button>

</nav>
      </>}
    </SectionCard>
  </PageShell>;
}
