import CreateOpportunityLink from "../components/opportunities/CreateOpportunityLink.jsx";
import {groupConsultantNames} from "../lib/consultantNameGroups.js";
import VendorLedgerPanel from "../components/consultants/VendorLedgerPanel.jsx";
import DirectMailDirectory from "../components/consultants/DirectMailDirectory.jsx";
import {EMPTY_CONSULTANT_FILTERS,consultantFilterOptions,filterConsultants,filterConsultantPanel,hasConsultantFilters} from "../lib/consultantIntelFilters.js";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import PageShell from "../components/ui/PageShell";
import SectionCard from "../components/ui/SectionCard";
import StatCard from "../components/ui/StatCard";
import Badge from "../components/ui/Badge";
import EmptyState from "../components/ui/EmptyState";

function money(value) {
  const amount = Number(value || 0);
  if (amount >= 1000000) return `$${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 1000) return `$${Math.round(amount / 1000)}K`;
  return `$${Math.round(amount).toLocaleString()}`;
}

function toneForScore(score) {
  const value = Number(score || 0);
  if (value >= 75) return "danger";
  if (value >= 50) return "warning";
  if (value >= 25) return "info";
  return "default";
}

function statusTone(value) {
  const text = String(value || "").toLowerCase();
  if (text === "complete") return "active";
  if (text === "partial") return "warning";
  if (text === "missing") return "danger";
  if (text.includes("active")) return "active";
  return "default";
}

function safeUrl(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

function joinText(values = []) {
  return values.filter(Boolean).map(String).join(" - ");
}

function normalizeArray(value) {
  return Array.isArray(value) ? value : [];
}

function getConsultantId(consultant) {
  return consultant?.id || consultant?.consultant_id || consultant?.source_id;
}

function getConsultantName(consultant) {
  return consultant?.name || consultant?.firm_name || consultant?.consultant_name || "Consultant";
}

function mergeConsultantLists(...lists) {
  const map = new Map();

  for (const list of lists) {
    for (const item of normalizeArray(list)) {
      const id = getConsultantId(item);
      const name = getConsultantName(item);
      const key = id ? `id:${id}` : `unidentified:${map.size}`;

      const existing = map.get(key) || {};
      map.set(key, {
        ...existing,
        ...item,
        id: id || existing.id,
        name: name || existing.name,
      });
    }
  }

  return [...map.values()].sort((a, b) => {
    const aScore = Number(a.influence_score || a.battleground_score || 0);
    const bScore = Number(b.influence_score || b.battleground_score || 0);
    return bScore - aScore;
  });
}

function ContactField({ label, value, href }) {
  return (
    <div className="vs-card-muted" style={{ padding: "10px 12px", display: "grid", gap: 4, minHeight: 74 }}>
      <div className="vs-stat-label">{label}</div>
      {href ? (
        <a
          href={href}
          target={href.startsWith("mailto:") || href.startsWith("tel:") ? undefined : "_blank"}
          rel="noreferrer"
          style={{ color: ["Website","Email"].includes(label) ? "#3b82f6" : "var(--vs-text)", fontWeight: 800, textDecoration: ["Website","Email"].includes(label) ? "underline" : "none", textUnderlineOffset: 3, wordBreak: "break-word" }}
        >
          {value || "N/A"}
        </a>
      ) : (
        <div style={{ color: "var(--vs-text)", fontWeight: 800, wordBreak: "break-word" }}>{value || "N/A"}</div>
      )}
    </div>
  );
}

function CandidateRelationshipRow({ row }) {
  return (
    <div className="vs-card-muted consultant-relationship-card" style={{ padding: 12, display: "grid", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div>
          <div style={{ color: "var(--vs-text)", fontWeight: 900 }}>
            {row.candidate_name || row.candidate_full_name || row.candidate_record_name || "Candidate"}
          </div>
          <div style={{ color: "var(--vs-text-muted)", fontSize: 12, marginTop: 4 }}>
            {joinText([row.candidate_state || "State N/A", row.candidate_office || "Office N/A", row.candidate_party || "Party N/A"])}
          </div>
        </div>
        <Badge tone="info">{money(row.total_amount)}</Badge>
      </div>

      <div className="vs-chip-row">
        <Badge tone="accent">{row.category || "Consulting"}</Badge>
        <Badge tone="info">{row.transaction_count || 0} transactions</Badge>
        <Badge tone="warning">Confidence {row.confidence || 0}</Badge>
        {row.last_disbursement_date ? <Badge tone="default">Last {String(row.last_disbursement_date).slice(0, 10)}</Badge> : null}
      </div>

      {row.purpose ? <div style={{ color: "var(--vs-text-muted)", fontSize: 12, lineHeight: 1.45 }}>{row.purpose}</div> : null}
    </div>
  );
}

function ConsultantCard({ consultant, grouped = false, expanded, loadingProfile, enrichingContact, profile, onToggle, onOpenProfile, onOpenGraph, onEnrichContact }) {
  const name = getConsultantName(consultant);
  const mergedConsultant = { ...(consultant || {}), ...(profile?.consultant || {}) };
  const website = safeUrl(mergedConsultant.website);
  const email = mergedConsultant.email || mergedConsultant.contact_email || "";
  const phone = mergedConsultant.phone || "";
  const linkedin = safeUrl(mergedConsultant.linkedin_url);
  const address = mergedConsultant.address || "";
  const relationships = normalizeArray(profile?.relationships);
  const summary = profile?.summary || {};
  const contactStatus = mergedConsultant.contact_status || "missing";
  const contactConfidence = Number(mergedConsultant.contact_confidence || 0);

  return (
    <article className="vs-card-muted" style={{ padding: 16, minWidth: 0, overflowWrap: "anywhere", display: "grid", gap: 10 }}>
      <h3 style={{margin:0}}>{name}</h3>
      <CreateOpportunityLink kind="consultant" entityKey={getConsultantId(consultant)} />
      <small>Consultant record ID: {getConsultantId(consultant) || "Not reported"}{grouped ? " · Separate legacy record; identity review pending" : ""}</small>
      <div>{mergedConsultant.category || "Specialty not reported"} · {mergedConsultant.state || "Location not assigned"}</div>
      {mergedConsultant.services ? <div>{mergedConsultant.services}</div> : null}
      <div>{website ? <a href={website} target="_blank" rel="noreferrer" style={{color:"#3b82f6",fontWeight:700,textDecoration:"underline",textUnderlineOffset:3}}>Listed website</a> : <small>Website not reported</small>}</div>
      {email ? <div>Listed business email: <a href={`mailto:${email}`} style={{color:"#3b82f6",fontWeight:700,textDecoration:"underline",textUnderlineOffset:3}}>{email}</a></div> : null}
      {phone ? <div>Listed business phone: <a href={`tel:${String(phone).replace(/[^+\d]/g, "")}`}>{phone}</a></div> : null}
      <small>Contact {contactStatus} · Source: {mergedConsultant.contact_source || mergedConsultant.source || "Not reported"}</small>
      {safeUrl(mergedConsultant.contact_source_url) ? <a href={safeUrl(mergedConsultant.contact_source_url)} target="_blank" rel="noreferrer">Contact source</a> : null}
      <small>Imported consultant record. Listed contacts and historical relationships do not establish current availability or current clients.</small>
      <button type="button" aria-expanded={expanded} onClick={onToggle} style={{ appearance: "none", border: 0, background: "transparent", padding: 0, textAlign: "left", cursor: "pointer", display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ color: "var(--vs-text)", fontWeight: 900, fontSize: 14 }}>FEC details and candidate relationships</div>
            <div style={{ color: "var(--vs-text-muted)", fontSize: 12, marginTop: 4 }}>
              {joinText([mergedConsultant.category || "Political Consulting", mergedConsultant.state || "Location not assigned"])}
            </div>
          </div>

          <div className="vs-chip-row">
            <Badge tone={toneForScore(mergedConsultant.influence_score)}>Influence {mergedConsultant.influence_score || 0}</Badge>
            <Badge tone={toneForScore(mergedConsultant.exposure_score)}>{mergedConsultant.risk_label || "Signal"}</Badge>
            <Badge tone={statusTone(contactStatus)}>Contact {contactStatus}</Badge>
            <Badge tone="default">{expanded ? "Hide Candidates" : "Show Candidates"}</Badge>
          </div>
        </div>

        <div className="vs-chip-row">
          <Badge tone="info">{money(mergedConsultant.total_fec_disbursements || summary.total_amount)}</Badge>
          <Badge tone="accent">{mergedConsultant.clients_count || mergedConsultant.mapped_candidates || summary.relationship_count || 0} clients</Badge>
          <Badge tone="warning">Battleground {mergedConsultant.battleground_score || 0}</Badge>
          <Badge tone="info">Overlap {mergedConsultant.overlap_score || 0}</Badge>
          <Badge tone={toneForScore(contactConfidence)}>Contact Confidence {contactConfidence}%</Badge>
        </div>

        {mergedConsultant.risk_summary ? <div style={{ color: "var(--vs-text-muted)", fontSize: 12, lineHeight: 1.5 }}>{mergedConsultant.risk_summary}</div> : null}
      </button>

      {expanded ? (
        <div className="vs-stack">
          <SectionCard
            title="Consultant Contact"
            subtitle="Available contact information, enrichment confidence, and source details."
            right={
              <button type="button" className="vs-button vs-button-secondary" onClick={onEnrichContact} disabled={enrichingContact}>
                {enrichingContact ? "Enriching..." : "Enrich Contact"}
              </button>
            }
          >
            <style>{`
  .consultant-contact-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
    gap: 12px;
    min-width: 0;
    align-items: stretch;
  }
  .consultant-contact-grid > * {
    min-width: 0;
    max-width: 100%;
    height: auto;
    box-sizing: border-box;
  }
  .consultant-contact-grid a,
  .consultant-contact-grid .vs-stat-label,
  .consultant-contact-grid .vs-stat-value,
  .consultant-contact-grid .vs-stat-delta,
  .consultant-contact-grid > * > div {
    min-width: 0;
    max-width: 100%;
    white-space: normal !important;
    overflow-wrap: anywhere;
    word-break: normal !important;
    text-overflow: clip;
    overflow: visible;
    max-height: none;
    -webkit-line-clamp: unset;
    line-height: 1.5;
  }
  .consultant-contact-grid .vs-stat-value {
    font-size: 1rem;
  }
  .consultant-relationship-card {
    min-width: 0;
    max-width: 100%;
    height: auto;
    box-sizing: border-box;
  }
  .consultant-relationship-card div,
  .consultant-relationship-card span {
    min-width: 0;
    max-width: 100%;
    white-space: normal !important;
    overflow-wrap: anywhere;
    word-break: normal;
    text-overflow: clip;
    overflow: visible;
    max-height: none;
    -webkit-line-clamp: unset;
    line-height: 1.5;
  }
  .consultant-relationship-card .vs-chip-row {
    flex-wrap: wrap;
  }
`}</style>
            <div className="consultant-contact-grid">
              <ContactField label="Website" value={website || "N/A"} href={website || undefined} />
              <ContactField label="Email" value={email || "N/A"} href={email ? `mailto:${email}` : undefined} />
              <ContactField label="Phone" value={phone || "N/A"} href={phone ? `tel:${phone}` : undefined} />
              <ContactField label="LinkedIn" value={linkedin ? "Open LinkedIn" : "N/A"} href={linkedin || undefined} />
            </div>

            <div className="consultant-contact-grid" style={{ marginTop: 12 }}>
              <StatCard label="Contact Status" value={contactStatus} subtext="Enrichment state" />
              <StatCard label="Confidence" value={`${contactConfidence}%`} subtext="Contact confidence" />
              <StatCard label="Verified" value={mergedConsultant.contact_verified_at ? "Yes" : "No"} subtext={mergedConsultant.contact_verified_at ? String(mergedConsultant.contact_verified_at).slice(0, 10) : "Not verified"} />
              <StatCard label="Last Enriched" value={mergedConsultant.contact_enriched_at ? String(mergedConsultant.contact_enriched_at).slice(0, 10) : "N/A"} subtext={mergedConsultant.contact_source || "No source"} />
            </div>

            {address ? <div className="vs-banner" style={{ marginTop: 12 }}><strong>Address:</strong> {address}</div> : null}
            {mergedConsultant.contact_source_url ? <div className="vs-banner" style={{ marginTop: 12 }}><strong>Source URL:</strong> {mergedConsultant.contact_source_url}</div> : null}
            {!website && !email && !phone && !linkedin ? <div className="vs-banner" style={{ marginTop: 12 }}>Contact details are not always included in FEC disbursement data. Use Enrich Contact to infer and store a first-pass contact record.</div> : null}
          </SectionCard>

          <SectionCard
            title="Stored candidate relationships"
            subtitle="Historical stored associations; these do not establish current clients or verified firm identity."
            right={
              <div className="vs-inline-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="vs-button vs-button-secondary" onClick={onOpenGraph}>Open Graph</button>
                <button type="button" className="vs-button" onClick={onOpenProfile}>Open Profile</button>
              </div>
            }
          >
            {loadingProfile ? (
              <EmptyState text="Loading candidate relationships..." />
            ) : relationships.length ? (
              <div className="vs-stack">
                <div className="consultant-contact-grid">
                  <StatCard label="Relationships" value={summary.relationship_count || relationships.length} subtext="Mapped candidates" />
                  <StatCard label="Total Spend" value={money(summary.total_amount)} subtext="FEC disbursements" />
                  <StatCard label="States" value={(summary.states || []).length} subtext={(summary.states || []).join(", ") || "N/A"} />
                  <StatCard label="Cross Party" value={summary.has_cross_party_overlap ? "Yes" : "No"} subtext="Overlap signal" />
                </div>
                {relationships.map((row) => <CandidateRelationshipRow key={row.id || `${row.candidate_id}-${row.committee_id}-${row.category}`} row={row} />)}
              </div>
            ) : (
              <EmptyState text="No candidate relationships mapped for this consultant yet." />
            )}
          </SectionCard>
        </div>
      ) : null}
    </article>
  );
}

function OverlapPanel({ overlaps = [] }) {
  return (
    <SectionCard title="Consultant Overlap Detection" subtitle="Shared consultant networks and cross-party exposure signals.">
      <div className="vs-stack">
        {overlaps.length ? overlaps.map((item) => (
          <div key={item.consultant_id} className="vs-card-muted" style={{ padding: 14, display: "grid", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <strong style={{ color: "var(--vs-text)" }}>{item.consultant_name}</strong>
              <Badge tone={item.overlap_type === "cross_party_exposure" ? "danger" : "warning"}>{item.risk_label}</Badge>
            </div>
            <div className="vs-chip-row">
              <Badge tone="info">{item.candidate_count} candidates</Badge>
              <Badge tone="accent">{item.state_count} states</Badge>
              <Badge tone="warning">{item.party_count} parties</Badge>
              <Badge tone="info">{money(item.total_amount)}</Badge>
            </div>
          </div>
        )) : <EmptyState text="No overlap records in the current loaded results." />}
      </div>
    </SectionCard>
  );
}

function ExposurePanel({ exposure = [] }) {
  const navigate = useNavigate();
  return (
    <SectionCard
      title="Opposition Exposure"
      subtitle="Historical candidate associations for review; opposition status is not established by this list."
    >
      <p style={{color:"var(--vs-text-muted)",fontSize:13}}>
        These are stored relationships ranked by reported amount, not confirmed
        conflicts or current clients. No reference party is applied by this view.
        Open an entry for details or select the consultant to view their profile.
      </p>
      <div className="vs-stack">
        {exposure.length ? exposure.map((item, index) => (
          <details
            key={`${item.consultant_id}-${item.candidate_id}-${index}`}
            className="vs-card-muted"
            style={{padding:14,minWidth:0,overflowWrap:"anywhere"}}
          >
            <summary style={{cursor:"pointer",fontWeight:700,lineHeight:1.5}}>
              {item.consultant_name} — {item.candidate_name || "Candidate not reported"}
              {" · "}{item.candidate_party || "Party not reported"} · Review
            </summary>
            <div style={{display:"grid",gap:10,marginTop:12,minWidth:0}}>
              {item.consultant_id ? (
                <button
                  type="button"
                  onClick={() => navigate(`/consultants/${encodeURIComponent(item.consultant_id)}`)}
                  style={{
                    appearance:"none",border:0,background:"transparent",
                    padding:0,textAlign:"left",cursor:"pointer",
                    color:"#3b82f6",fontWeight:700,
                    textDecoration:"underline",overflowWrap:"anywhere"
                  }}
                >
                  Open {item.consultant_name} profile
                </button>
              ) : null}
              <div><strong>Candidate:</strong> {item.candidate_name || "Not reported"}</div>
              <div><strong>Party:</strong> {item.candidate_party || "Not reported"}</div>
              <div><strong>State:</strong> {item.candidate_state || "Not reported"}</div>
              <div><strong>Office:</strong> {item.candidate_office || "Not reported"}</div>
              <div><strong>Stored amount:</strong> {money(item.total_amount)}</div>
              <div><strong>Stored transaction count:</strong> {item.transaction_count ?? "Not reported"}</div>
              <div><strong>Last disbursement:</strong> {item.last_disbursement_date ? String(item.last_disbursement_date).slice(0,10) : "Not reported"}</div>
              <div><strong>Stored confidence:</strong> {item.confidence ?? "Not reported"}</div>
              <small style={{color:"var(--vs-text-muted)",lineHeight:1.5}}>
                Amounts and counts come from existing stored associations.
                This view does not reconcile amendments, verify firm identity,
                establish a current client relationship, or prove a conflict.
                Confidence is a stored matching signal, not an independent verification.
              </small>
            </div>
          </details>
        )) : <EmptyState text="No stored exposure-review relationships in the current loaded results." />}
      </div>
    </SectionCard>
  );
}

export default function ConsultantIntel() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [scoring, setScoring] = useState(false);
  const [error, setError] = useState("");
  const [dashboard, setDashboard] = useState(null);
  const [rankings, setRankings] = useState([]);
  const [battlegrounds, setBattlegrounds] = useState([]);
  const [overlaps, setOverlaps] = useState([]);
  const [exposure, setExposure] = useState([]);
  const [directoryRows,setDirectoryRows] = useState([]);
  const [directoryLoading,setDirectoryLoading] = useState(true);
  const [directoryError,setDirectoryError] = useState("");
  const [directoryReload,setDirectoryReload] = useState(0);
  const [expandedId, setExpandedId] = useState(null);
  const [filters,setFilters] = useState(()=>({...EMPTY_CONSULTANT_FILTERS}));
  const [profilesById, setProfilesById] = useState({});
  const [profileLoadingById, setProfileLoadingById] = useState({});
  const [contactLoadingById, setContactLoadingById] = useState({});

  const demoMode = typeof window !== "undefined" && localStorage.getItem("vs_demo_mode") === "1";

  async function loadData() {
    try {
      setLoading(true);
      setError("");
      const [riskDash, ranks, bg, ov, exp] = await Promise.all([
        api.get("/consultants/risk/dashboard", { params: { limit: 50 } }).then((r) => r.data),
        api.get("/consultants/import/rankings", { params: { limit: 50 } }).then((r) => r.data),
        api.get("/consultants/import/battleground-rankings", { params: { limit: 50 } }).then((r) => r.data),
        api.get("/consultants/import/overlaps", { params: { limit: 25 } }).then((r) => r.data),
        api.get("/consultants/import/opposition-exposure", { params: { limit: 25 } }).then((r) => r.data),
      ]);
      setDashboard(riskDash || null);
      setRankings(ranks?.results || []);
      setBattlegrounds(bg?.results || []);
      setOverlaps(ov?.results || []);
      setExposure(exp?.results || []);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Failed to load consultant intelligence.");
    } finally {
      setLoading(false);
    }
  }

  async function loadProfile(consultant, force = false) {
    const id = getConsultantId(consultant);
    if (!id) return;
    if (!force && profilesById[id]) return;
    try {
      setProfileLoadingById((prev) => ({ ...prev, [id]: true }));
      const result = await api.get(`/consultants/deep-intel/profile/${id}`).then((r) => r.data);
      setProfilesById((prev) => ({ ...prev, [id]: result || null }));
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Failed to load consultant profile.");
      setProfilesById((prev) => ({ ...prev, [id]: null }));
    } finally {
      setProfileLoadingById((prev) => ({ ...prev, [id]: false }));
    }
  }

  async function toggleConsultant(consultant) {
    const id = getConsultantId(consultant);
    if (!id) return;
    if (String(expandedId) === String(id)) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    await loadProfile(consultant);
  }

  async function enrichContactForConsultant(consultant) {
    const id = getConsultantId(consultant);
    if (!id) return;
    try {
      setContactLoadingById((prev) => ({ ...prev, [id]: true }));
      await api.post(`/consultants/contact-enrichment/${id}`, {});
      await loadProfile(consultant, true);
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Failed to enrich consultant contact.");
    } finally {
      setContactLoadingById((prev) => ({ ...prev, [id]: false }));
    }
  }

  async function runScore() {
    try {
      setScoring(true);
      await api.post("/consultants/risk/score", {});
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Failed to score consultant risk.");
    } finally {
      setScoring(false);
    }
  }

  useEffect(() => { loadData(); }, []);
  useEffect(()=>{
    let current=true;
    setDirectoryLoading(true);setDirectoryError("");setDirectoryRows([]);
    api.get("/consultants/direct-mail-directory",{params:{limit:100}}).then(({data})=>{
      if(data?.ok!==true||!Array.isArray(data.results)||Number(data.total)!==data.results.length)throw new Error("Directory response incomplete; reload or check backend deployment.");
      if(current)setDirectoryRows(data.results);
    }).catch(err=>{if(current)setDirectoryError(err?.response?.data?.error||err?.message||"Unable to load the Direct Mail directory.");})
      .finally(()=>{if(current)setDirectoryLoading(false);});
    return ()=>{current=false;};
  },[directoryReload]);

  const summary = dashboard?.summary || {};
  const highRiskCount = useMemo(() => Number(summary.high_exposure || 0) + Number(summary.watch_closely || 0), [summary]);
  const consultants = useMemo(() => mergeConsultantLists(rankings, battlegrounds, dashboard?.top_influence, dashboard?.top_exposure), [rankings, battlegrounds, dashboard]);

  const filterOptions = useMemo(()=>consultantFilterOptions([...consultants,...directoryRows]),[consultants,directoryRows]);
  const visibleConsultants = useMemo(()=>filterConsultants(consultants,filters),[consultants,filters]);
  const visibleConsultantGroups = useMemo(()=>groupConsultantNames(visibleConsultants).sort((a,b)=>a.name.localeCompare(b.name,"en",{sensitivity:"base",numeric:true})),[visibleConsultants]);
  const visibleDirectory = useMemo(()=>filterConsultants(directoryRows,filters),[directoryRows,filters]);
  const filtersActive = hasConsultantFilters(filters);
  const visibleOverlaps = useMemo(()=>filterConsultantPanel(overlaps,visibleConsultants,filtersActive),[overlaps,visibleConsultants,filtersActive]);
  const visibleExposure = useMemo(()=>filterConsultantPanel(exposure,visibleConsultants,filtersActive),[exposure,visibleConsultants,filtersActive]);
  function updateFilter(key,value){setFilters(current=>({...current,[key]:value}));}
  useEffect(()=>{
    if(expandedId!==null&&!visibleConsultants.some(row=>String(getConsultantId(row))===String(expandedId)))setExpandedId(null);
  },[visibleConsultants,expandedId]);

  return (
    <PageShell
      eyebrow="Consultant Intelligence"
      title="National consultant power map."
      description="Track live FEC consultant relationships, candidate relationships, contact enrichment, battleground rankings, overlap risks, and opposition exposure signals."
      demo={demoMode}
      demoText="Demo consultant intelligence mode is active."
    >
      {error ? <div className="vs-banner" style={{ borderColor: "#fecaca", background: "#fef2f2", color: "#b91c1c" }}>{error}</div> : null}

      <p style={{color:"var(--vs-text-muted)",fontSize:12}}>Dashboard summary below uses unfiltered legacy records and is not a count of unique firms. Name grouping does not recalculate legacy scores. Search and dropdowns apply to the sourced directory, loaded FEC network, and matching consultant IDs in the relationship panels.</p>
      <div className="vs-grid-4">
        <StatCard label="FEC Consultant Records" value={summary.fec_consultants || 0} subtext="Legacy rows; not unique firms" />
        <StatCard label="Avg Influence" value={summary.avg_influence || 0} subtext="Network scoring" />
        <StatCard label="Avg Exposure" value={summary.avg_exposure || 0} subtext="Opposition risk" />
        <StatCard label="Risk Watch" value={highRiskCount} subtext="High or watch closely" />
      </div>

      <SectionCard
        title="Consultant Intelligence Controls"
        subtitle="Refresh scoring after imports, reload panels, or enrich contacts from consultant records."
        right={
          <div className="vs-inline-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="vs-button vs-button-secondary" onClick={loadData} disabled={loading}>{loading ? "Loading..." : "Reload"}</button>
            <button type="button" className="vs-button" onClick={runScore} disabled={scoring}>{scoring ? "Scoring..." : "Run AI Risk Score"}</button>
          </div>
        }
      >
        <div className="vs-banner">Consultant intelligence is powered by FEC Schedule B disbursements, consultant-candidate mappings, contact enrichment, relationship density, battleground footprint, and overlap detection.</div>
      </SectionCard>

      <SectionCard title="Search Consultant Network" subtitle="Search directory firms and loaded FEC consultant records. State refers to the listed consultant location; unknown locations remain Not reported.">
        <style>{`
          .vs-consultant-filters{display:grid;grid-template-columns:minmax(220px,2fr) repeat(3,minmax(140px,1fr)) auto;gap:12px;align-items:end}
          .vs-consultant-filters label{display:grid;gap:6px;font-size:12px;color:var(--vs-text-muted);min-width:0}
          .vs-consultant-filters input,.vs-consultant-filters select{width:100%;min-width:0;min-height:42px;padding:9px 11px;border-radius:10px;border:1px solid rgba(148,163,184,.3);background:var(--vs-panel-bg,#111827);color:var(--vs-text,#f8fafc)}
          .vs-consultant-filters input:focus-visible,.vs-consultant-filters select:focus-visible{outline:2px solid #fb923c;outline-offset:2px}
          @media(max-width:1100px){.vs-consultant-filters{grid-template-columns:repeat(2,minmax(0,1fr))}}
          @media(max-width:600px){.vs-consultant-filters{grid-template-columns:minmax(0,1fr)}}
        `}</style>
        <div className="vs-consultant-filters" role="search" aria-label="Search consultant intelligence">
          <label htmlFor="consultant-name-search">Consultant or firm<input id="consultant-name-search" type="search" value={filters.search} onChange={event=>updateFilter('search',event.target.value)} placeholder="Search consultant or firm name" /></label>
          <label htmlFor="consultant-state-filter">Consultant state<select id="consultant-state-filter" value={filters.state} onChange={event=>updateFilter('state',event.target.value)}><option value="">All states / locations</option>{filterOptions.state.map(value=><option key={value} value={value}>{value}</option>)}</select></label>
          <label htmlFor="consultant-category-filter">Specialty / category<select id="consultant-category-filter" value={filters.category} onChange={event=>updateFilter('category',event.target.value)}><option value="">All specialties</option>{filterOptions.category.map(value=><option key={value} value={value}>{value}</option>)}</select></label>
          <label htmlFor="consultant-contact-filter">Contact status<select id="consultant-contact-filter" value={filters.contact} onChange={event=>updateFilter('contact',event.target.value)}><option value="">All contact statuses</option>{filterOptions.contact.map(value=><option key={value} value={value}>{value}</option>)}</select></label>
          <button type="button" className="vs-button vs-button-secondary" onClick={()=>setFilters({...EMPTY_CONSULTANT_FILTERS})} disabled={!filtersActive}>Clear filters</button>
        </div>
        <p role="status" aria-live="polite" style={{color:"var(--vs-text-muted)",fontSize:12}}>{loading?'Loading consultant results…':`${visibleDirectory.length} of ${directoryRows.length} directory listings and ${visibleConsultants.length} of ${consultants.length} loaded FEC consultant records match. ${visibleOverlaps.length} overlap records; ${visibleExposure.length} opposition records shown.`}</p>
        <p style={{color:"var(--vs-text-muted)",fontSize:12}}>The sourced Direct Mail directory is separate from FEC-ranked results and may include the same firms. FEC-loaded results are limited by the API: up to 50 records per ranking request and 25 per relationship-panel request. This is not a search of the full national directory. {filtersActive?'Relationship panels include only matched consultant IDs; names alone are not used to link records.':''}</p>
      </SectionCard>

      <VendorLedgerPanel />

      <DirectMailDirectory rows={visibleDirectory} total={directoryRows.length} loading={directoryLoading} error={directoryError} onReload={()=>setDirectoryReload(value=>value+1)} />

      {loading ? <EmptyState text="Loading consultant intelligence..." /> : (
        <div className="vs-stack">
          <SectionCard title="Consultant Network" subtitle="Every entry opens and closes. Repeated reported names share one entry; original consultant IDs and evidence remain separate." right={<Badge tone="info">{visibleConsultantGroups.length} name entries · {visibleConsultants.length} records</Badge>}>
            <p style={{color:"var(--vs-text-muted)",fontSize:12}}>Name grouping is for display, not verified firm identity or a count of unique firms. Spelling/punctuation variants may group together. Different names can still refer to the same firm. Groups cover only loaded, filtered records; no records are merged or deleted and no group spending total is calculated.</p>
            <div className="vs-grid-2" style={{alignItems:"start"}}>
              {visibleConsultantGroups.length ? visibleConsultantGroups.map((group) => {
                const cards = group.members.map((consultant, index) => {
                const id = getConsultantId(consultant);
                return (
                  <ConsultantCard
                    key={id ? `id:${id}` : `unidentified:${index}`}
                    consultant={consultant}
                    grouped={group.members.length > 1}
                    expanded={String(expandedId) === String(id)}
                    loadingProfile={Boolean(profileLoadingById[id])}
                    enrichingContact={Boolean(contactLoadingById[id])}
                    profile={profilesById[id]}
                    onToggle={() => toggleConsultant(consultant)}
                    onOpenProfile={() => navigate(`/consultants/${id}`)}
                    onOpenGraph={() => navigate(`/relationship-graph?consultant=${encodeURIComponent(getConsultantName(consultant))}`)}
                    onEnrichContact={() => enrichContactForConsultant(consultant)}
                  />
                );
                });
                return (
                  <details key={group.key} className="vs-card-muted" style={{padding:16,minWidth:0,overflowWrap:"anywhere"}}>
                    <summary style={{cursor:"pointer"}}><strong>{group.name}</strong> · {group.members.length} stored consultant {group.members.length === 1 ? "record" : "records"}</summary>
                    {group.members.length > 1 ? <p>These records share a reported name, but a shared name does not prove they are the same firm. Open each record for its own contacts and candidate associations. Legacy per-record amounts and scores are not a reconciled firm total.</p> : null}
                    {group.name_variants.length > 1 ? <p>Reported names: {group.name_variants.join(" · ")}</p> : null}
                    <div className="vs-stack">{cards}</div>
                  </details>
                );
              }) : <EmptyState text={filtersActive?"No loaded consultants match these filters. Clear filters or adjust your search.":"No consultant records found."} />}
            </div>
          </SectionCard>

          <div className="vs-grid-2" style={{ alignItems: "start" }}>
            <OverlapPanel overlaps={visibleOverlaps} />
            <ExposurePanel exposure={visibleExposure} />
          </div>
        </div>
      )}
    </PageShell>
  );
}