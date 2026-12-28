import { useEffect, useState } from "react";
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
  const [cycle, setCycle] = useState("2026");
  const [limit, setLimit] = useState(50);
  const [offset, setOffset] = useState(0);
  const [draft, setDraft] = useState({...emptyFilters});
  const [filters, setFilters] = useState({...emptyFilters});
  const [page, setPage] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setPage(null); setLoading(true); setError("");
    if (!user?.firm_id) {
      setError("Sign in with a firm account to view rankings.");
      setLoading(false);
      return () => controller.abort();
    }
    const params = buildDirectoryQuery(cycle, limit, offset, filters);
    api.get("/intelligence/rankings/directory", {
      params, timeout:30000, skipWorkspaceInjection:true, signal:controller.signal
    }).then(response => {
      if (active) setPage(readDirectoryPage(response.data, params));
    }).catch(err => {
      if (active) setError(err.response?.data?.error || err.message || "Rankings are unavailable.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; controller.abort(); };
  }, [user?.id, user?.firm_id, cycle, limit, offset, filters, revision]);

  function beginLoad() { setPage(null); setError(""); setLoading(true); }
  function changeCycle(event) {
    beginLoad(); setOffset(0); setCycle(event.target.value);
  }
  function changeSize(event) {
    beginLoad(); setOffset(0); setLimit(Number(event.target.value));
  }
  function changeDraft(key, value) { setDraft(current => ({...current, [key]:value})); }
  function applyFilters(event) {
    event.preventDefault(); beginLoad(); setOffset(0);
    const {q, state, office, party} = buildDirectoryQuery(cycle, limit, 0, draft);
    setFilters({q, state, office, party});
  }
  function resetFilters() {
    beginLoad(); setDraft({...emptyFilters}); setFilters({...emptyFilters}); setOffset(0);
  }
  function jump(nextOffset) {
    if (loading || nextOffset < 0 || nextOffset === offset) return;
    beginLoad(); setOffset(nextOffset);
  }
  const rows = page?.rows || [];
  const first = rows.length ? offset + 1 : 0;
  const last = rows.length ? offset + rows.length : 0;
  const currentPage = Math.floor(offset / limit) + 1;
  const pageCount = page ? Math.max(1, Math.ceil(page.totalMatches / limit)) : 1;
  const field = {display:"grid", gap:6, minWidth:0, flex:"1 1 150px"};
  const control = {minWidth:0, width:"100%"};
  return <PageShell title="Power Rankings" description="Public FEC candidate fundraising rankings. These national public records are separate from client and operational activity within your firm.">
    <SectionCard title="Search national candidate rankings" subtitle="Choose an election cycle and search recorded FEC financial data. Filters preserve national ranking positions.">
      <div style={{display:"flex", gap:12, flexWrap:"wrap", marginBottom:14}}>
        <label style={field}>Election cycle
          <select id="rankings-election-cycle" value={cycle} onChange={changeCycle} style={control}>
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
      right={<button className="vs-button vs-button-secondary" type="button" disabled={loading}
        onClick={()=>{beginLoad(); setRevision(value=>value+1);}}>Refresh rankings</button>}>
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
      {offset > 0 && offset >= page.totalMatches
        ? "Page outside current results"
        : `Page ${currentPage} of ${pageCount}`}
    </span>
  </div>

  <button type="button" className="vs-button vs-button-secondary"
    onClick={()=>jump(offset+limit)}
    disabled={offset+limit>=page.totalMatches}>Next</button>

</nav>
      </>}
    </SectionCard>
  </PageShell>;
}
