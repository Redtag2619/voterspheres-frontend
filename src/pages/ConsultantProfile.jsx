import CreateOpportunityLink from "../components/opportunities/CreateOpportunityLink.jsx";
import SharedConsultantEvidencePanel from "../components/consultants/SharedConsultantEvidencePanel.jsx";
import { useEffect, useMemo, useState } from "react";

import { Link, useNavigate, useParams } from "react-router-dom";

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



function tone(score) {

  const value = Number(score || 0);

  if (value >= 75) return "danger";

  if (value >= 50) return "warning";

  if (value >= 25) return "info";

  return "default";

}



function riskTone(value) {

  const text = String(value || "").toLowerCase();

  if (text.includes("high") || text.includes("exposure")) return "danger";

  if (text.includes("watch") || text.includes("elevated")) return "warning";

  if (text.includes("strategic") || text.includes("asset")) return "active";

  return "default";

}



function safeText(value, fallback = "N/A") {

  if (value === undefined || value === null || value === "") return fallback;

  return String(value);

}



function safeUrl(value) {

  if (!value) return "";

  const next = String(value).trim();

  if (!next) return "";

  if (next.startsWith("http://") || next.startsWith("https://")) return next;

  return `https://${next}`;

}



function joinText(values = []) {

  return values.filter(Boolean).map(String).join(" - ");

}



function BarRow({ label, value, amount, max }) {

  const width = max > 0 ? Math.max(4, Math.round((Number(amount || 0) / max) * 100)) : 0;



  return (

    <div className="vs-card-muted" style={{ padding: 12, display: "grid", gap: 8 }}>

      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>

        <strong style={{ color: "var(--vs-text)" }}>{label}</strong>

        <Badge tone="info">{value}</Badge>

      </div>

      <div style={{ height: 8, borderRadius: 999, background: "rgba(148, 163, 184, 0.18)", overflow: "hidden" }}>

        <div style={{ width: `${width}%`, height: "100%", borderRadius: 999, background: "var(--vs-accent, #6366f1)" }} />

      </div>

    </div>

  );

}



function ContactCard({ consultant, onEnrich, enriching }) {

  const website = safeUrl(consultant?.website);

  const email = consultant?.email || consultant?.contact_email || "";

  const phone = consultant?.phone || "";

  const linkedin = safeUrl(consultant?.linkedin_url);

  const address = consultant?.address || "";

  const confidence = Number(consultant?.contact_confidence || 0);

  const status = consultant?.contact_status || "missing";



  return (

    <SectionCard

      title="Consultant Contact"

      subtitle="Available contact details, verification status, and enrichment confidence."

      right={

        <button type="button" className="vs-button vs-button-secondary" onClick={onEnrich} disabled={enriching}>

          {enriching ? "Enriching..." : "Enrich Contact"}

        </button>

      }

    >

      <div className="vs-grid-4">

        <StatCard label="Contact Status" value={status} subtext="Enrichment state" />

        <StatCard label="Confidence" value={`${confidence}%`} subtext="Contact confidence" />

        <StatCard label="Verified" value={consultant?.contact_verified_at ? "Yes" : "No"} subtext={consultant?.contact_verified_at ? String(consultant.contact_verified_at).slice(0, 10) : "Not verified"} />

        <StatCard label="Source" value={consultant?.contact_source || "N/A"} subtext={consultant?.contact_enriched_at ? `Updated ${String(consultant.contact_enriched_at).slice(0, 10)}` : "Not enriched"} />

      </div>



      <div className="vs-grid-4" style={{ marginTop: 12 }}>

        <div className="vs-card-muted" style={{ padding: 12, display: "grid", gap: 6 }}>

          <div className="vs-stat-label">Website</div>

          {website ? <a href={website} target="_blank" rel="noreferrer" style={{ color: "var(--vs-text)", fontWeight: 800, textDecoration: "none", wordBreak: "break-word" }}>{website}</a> : <strong style={{ color: "var(--vs-text)" }}>N/A</strong>}

        </div>



        <div className="vs-card-muted" style={{ padding: 12, display: "grid", gap: 6 }}>

          <div className="vs-stat-label">Email</div>

          {email ? <a href={`mailto:${email}`} style={{ color: "var(--vs-text)", fontWeight: 800, textDecoration: "none", wordBreak: "break-word" }}>{email}</a> : <strong style={{ color: "var(--vs-text)" }}>N/A</strong>}

        </div>



        <div className="vs-card-muted" style={{ padding: 12, display: "grid", gap: 6 }}>

          <div className="vs-stat-label">Phone</div>

          {phone ? <a href={`tel:${phone}`} style={{ color: "var(--vs-text)", fontWeight: 800, textDecoration: "none" }}>{phone}</a> : <strong style={{ color: "var(--vs-text)" }}>N/A</strong>}

        </div>



        <div className="vs-card-muted" style={{ padding: 12, display: "grid", gap: 6 }}>

          <div className="vs-stat-label">LinkedIn</div>

          {linkedin ? <a href={linkedin} target="_blank" rel="noreferrer" style={{ color: "var(--vs-text)", fontWeight: 800, textDecoration: "none", wordBreak: "break-word" }}>Open LinkedIn</a> : <strong style={{ color: "var(--vs-text)" }}>N/A</strong>}

        </div>

      </div>



      {address ? (

        <div className="vs-banner" style={{ marginTop: 12 }}>

          <strong>Address:</strong> {address}

        </div>

      ) : null}



      {consultant?.contact_source_url ? (

        <div className="vs-banner" style={{ marginTop: 12 }}>

          <strong>Source URL:</strong> {consultant.contact_source_url}

        </div>

      ) : null}

    </SectionCard>

  );

}



function normalizeRiskFlag(flag, index) {

  if (typeof flag === "string" || typeof flag === "number") {

    const label = String(flag).trim() || `Risk flag ${index + 1}`;

    return {

      id: `risk-flag-${index}-${label}`,

      label,

      detail: "",

      severity: label,

    };

  }



  if (!flag || typeof flag !== "object") {

    return {

      id: `risk-flag-${index}`,

      label: `Risk flag ${index + 1}`,

      detail: "",

      severity: "monitor",

    };

  }



  const label =

    flag.label ||

    flag.title ||

    flag.name ||

    flag.type ||

    flag.code ||

    flag.risk ||

    flag.message ||

    `Risk flag ${index + 1}`;



  const detail =

    flag.description ||

    flag.detail ||

    flag.summary ||

    (flag.message && flag.message !== label ? flag.message : "");



  return {

    id: `${flag.id || flag.code || String(label)}-${index}`,

    label: String(label),

    detail: detail ? String(detail) : "",

    severity:

      flag.severity ||

      flag.level ||

      flag.status ||

      flag.risk ||

      label,

  };

}



function RiskFlags({ flags = [] }) {

  const rows = (Array.isArray(flags) ? flags : [])

    .map(normalizeRiskFlag)

    .filter((flag) => flag.label);



  return (

    <SectionCard

      title="Consultant Risk Flags"

      subtitle="Disclosure, concentration, overlap, exposure, and network conditions requiring review."

      right={

        <Badge tone={rows.length ? "warning" : "active"}>

          {rows.length ? `${rows.length} flagged` : "No active flags"}

        </Badge>

      }

    >

      {rows.length ? (

        <div className="vs-stack">

          {rows.slice(0, 12).map((flag) => (

            <div

              key={flag.id}

              className="vs-card-muted"

              style={{

                padding: 14,

                display: "flex",

                alignItems: "flex-start",

                justifyContent: "space-between",

                gap: 12,

                flexWrap: "wrap",

              }}

            >

              <div style={{ minWidth: 0, flex: "1 1 280px" }}>

                <strong

                  style={{

                    display: "block",

                    color: "var(--vs-text)",

                    overflowWrap: "anywhere",

                  }}

                >

                  {flag.label}

                </strong>

                {flag.detail ? (

                  <div

                    style={{

                      marginTop: 5,

                      color: "var(--vs-text-muted)",

                      fontSize: 12,

                      lineHeight: 1.5,

                      overflowWrap: "anywhere",

                    }}

                  >

                    {flag.detail}

                  </div>

                ) : null}

              </div>

              <Badge tone={riskTone(flag.severity)}>

                {safeText(flag.severity, "Monitor")}

              </Badge>

            </div>

          ))}

        </div>

      ) : (

        <EmptyState text="No consultant risk flags are active for this profile." />

      )}

    </SectionCard>

  );

}



function RelationshipRow({ row = {} }) {

  const candidateName =

    row.candidate_name ||

    row.candidate_full_name ||

    row.candidate_record_name ||

    "Candidate";



  const geography =

    row.candidate_state ||

    row.state ||

    "State N/A";



  const office =

    row.candidate_office ||

    row.office ||

    "Office N/A";



  const party =

    row.candidate_party ||

    row.party ||

    "Party N/A";



  const amount =

    row.total_amount ??

    row.amount ??

    row.disbursement_amount ??

    0;



  const transactionCount =

    row.transaction_count ??

    row.transactions ??

    row.disbursement_count ??

    0;



  const confidence =

    row.confidence ??

    row.confidence_score ??

    row.relationship_confidence ??

    0;



  const lastActivity =

    row.last_disbursement_date ||

    row.last_transaction_date ||

    row.updated_at ||

    "";



  const purpose =

    row.purpose ||

    row.description ||

    row.disbursement_description ||

    "";



  return (

    <div

      className="vs-card-muted"

      style={{ padding: 12, display: "grid", gap: 8, minWidth: 0 }}

    >

      <div

        style={{

          display: "flex",

          justifyContent: "space-between",

          gap: 10,

          flexWrap: "wrap",

          alignItems: "flex-start",

        }}

      >

        <div style={{ minWidth: 0, flex: "1 1 280px" }}>

          <div

            style={{

              color: "var(--vs-text)",

              fontWeight: 900,

              overflowWrap: "anywhere",

            }}

          >

            {candidateName}

          </div>

          <div

            style={{

              color: "var(--vs-text-muted)",

              fontSize: 12,

              marginTop: 4,

              overflowWrap: "anywhere",

            }}

          >

            {joinText([geography, office, party])}

          </div>

        </div>

        <Badge tone="info">{money(amount)}</Badge>

      </div>



      <div className="vs-chip-row">

        <Badge tone="accent">{row.category || row.service_category || "Consulting"}</Badge>

        <Badge tone="info">{transactionCount} transactions</Badge>

        <Badge tone="warning">Confidence {confidence}</Badge>

        {lastActivity ? (

          <Badge tone="default">

            Last {String(lastActivity).slice(0, 10)}

          </Badge>

        ) : null}

      </div>



      {row.committee_name ? (

        <div style={{ color: "var(--vs-text-muted)", fontSize: 12 }}>

          <strong>Committee:</strong> {row.committee_name}

        </div>

      ) : null}



      {purpose ? (

        <div

          style={{

            color: "var(--vs-text-muted)",

            fontSize: 12,

            lineHeight: 1.45,

            overflowWrap: "anywhere",

          }}

        >

          {purpose}

        </div>

      ) : null}

    </div>

  );

}





function MixPanel({ title, subtitle, rows = [], labelKey, amountKey = "total_amount", countKey = "candidate_count" }) {

  const max = Math.max(...rows.map((row) => Number(row[amountKey] || 0)), 0);



  return (

    <SectionCard title={title} subtitle={subtitle}>

      <div className="vs-stack">

        {rows.length ? rows.slice(0, 8).map((row) => (

          <BarRow

            key={row[labelKey] || JSON.stringify(row)}

            label={row[labelKey] || "Unknown"}

            value={`${money(row[amountKey])} - ${row[countKey] || 0} candidates`}

            amount={row[amountKey]}

            max={max}

          />

        )) : <EmptyState text="No records available." />}

      </div>

    </SectionCard>

  );

}



function SharedNetworkPanel({ rows = [] }) {

  return (

    <SectionCard title="Shared Consultant Network" subtitle="Other consultants working on the same candidate relationships.">

      <div className="vs-stack">

        {rows.length ? rows.slice(0, 10).map((row) => (

          <div key={row.consultant_id} className="vs-card-muted" style={{ padding: 14, display: "grid", gap: 8 }}>

            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>

              <strong style={{ color: "var(--vs-text)" }}>{row.consultant_name}</strong>

              <Badge tone={tone(row.exposure_score)}>Exposure {row.exposure_score || 0}</Badge>

            </div>

            <div className="vs-chip-row">

              <Badge tone="info">{row.shared_candidate_count || 0} shared candidates</Badge>

              <Badge tone="accent">{money(row.shared_amount)}</Badge>

              <Badge tone="warning">Influence {row.influence_score || 0}</Badge>

            </div>

            <div style={{ color: "var(--vs-text-muted)", fontSize: 12 }}>

              {joinText([...(row.states || []), ...(row.parties || [])]) || "No shared state or party details available."}

            </div>

          </div>

        )) : <EmptyState text="No shared consultant network detected yet." />}

      </div>

    </SectionCard>

  );

}



function TimelinePanel({ snapshots = [] }) {

  return (

    <SectionCard title="Influence Timeline" subtitle="Recent consultant risk scoring snapshots.">

      <div className="vs-stack">

        {snapshots.length ? snapshots.slice(0, 10).map((row) => (

          <div key={row.id} className="vs-card-muted" style={{ padding: 14, display: "grid", gap: 8 }}>

            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>

              <strong style={{ color: "var(--vs-text)" }}>{String(row.created_at || "").slice(0, 10) || "Snapshot"}</strong>

              <Badge tone={riskTone(row.risk_label)}>{row.risk_label || "Signal"}</Badge>

            </div>

            <div className="vs-chip-row">

              <Badge tone="info">Influence {row.influence_score || 0}</Badge>

              <Badge tone="warning">Battleground {row.battleground_score || 0}</Badge>

              <Badge tone="accent">Overlap {row.overlap_score || 0}</Badge>

              <Badge tone="danger">Exposure {row.exposure_score || 0}</Badge>

            </div>

            {row.risk_summary ? <div style={{ color: "var(--vs-text-muted)", fontSize: 12 }}>{row.risk_summary}</div> : null}

          </div>

        )) : <EmptyState text="No influence snapshots available yet. Run consultant risk scoring to generate history." />}

      </div>

    </SectionCard>

  );

}



export default function ConsultantProfile() {

  const { id } = useParams();

  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [profile, setProfile] = useState(null);

  const [enrichingContact, setEnrichingContact] = useState(false);



  async function enrichContact() {

    try {

      setEnrichingContact(true);

      await api.post(`/consultants/contact-enrichment/${id}`, {});

      await loadProfile();

    } catch (err) {

      setError(err?.response?.data?.error || err?.message || "Failed to enrich consultant contact.");

    } finally {

      setEnrichingContact(false);

    }

  }



  async function loadProfile() {

    try {

      setLoading(true);

      setError("");



      const result = await api

        .get(`/consultants/deep-intel/profile/${id}`)

        .then((response) => response.data);



      setProfile(result || null);

    } catch (err) {

      setError(err?.response?.data?.error || err?.message || "Failed to load consultant deep intelligence.");

    } finally {

      setLoading(false);

    }

  }



  useEffect(() => {

    loadProfile();

  }, [id]);



  const consultant = profile?.consultant || null;

  const relationships = profile?.relationships || [];

  const summary = profile?.summary || {};



  const topRelationships = useMemo(() => {

    return [...relationships]

      .sort((a, b) => Number(b.total_amount || 0) - Number(a.total_amount || 0))

      .slice(0, 50);

  }, [relationships]);



  return (

    <PageShell

      eyebrow="Consultant Deep Intelligence"

      title={consultant?.name || consultant?.firm_name || "Consultant intelligence profile"}

      description="Influence score, candidate relationships, PAC and committee footprint, service mix, state heatmap, shared networks, and AI risk narrative."

    >

      {error ? (

        <div className="vs-banner" style={{ borderColor: "#fecaca", background: "#fef2f2", color: "#b91c1c" }}>

          {error}

        </div>

      ) : null}



      {loading ? (

        <EmptyState text="Loading consultant deep intelligence..." />

      ) : !consultant ? (

        <EmptyState text="Consultant not found." />

      ) : (

        <div className="vs-stack">

          <SectionCard

            title={consultant.name || consultant.firm_name}

            subtitle={joinText([consultant.category || "Political Consulting", consultant.state || "National", consultant.source || "FEC / internal"])}

            right={

              <div className="vs-inline-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>

                <CreateOpportunityLink kind="consultant" entityKey={consultant.id} />
                <button type="button" className="vs-button vs-button-secondary" onClick={() => navigate("/consultant-intel")}>Back to Consultant Intel</button>

                <Link className="vs-button" to={`/relationship-graph?consultant=${encodeURIComponent(consultant.name || consultant.firm_name || "")}`}>Open Graph</Link>

              </div>

            }

          >

            <div className="vs-grid-4">

              <StatCard label="Influence" value={consultant.influence_score || 0} subtext={consultant.risk_label || "Network score"} />

              <StatCard label="Battleground" value={consultant.battleground_score || 0} subtext="State pressure" />

              <StatCard label="Overlap" value={consultant.overlap_score || 0} subtext="Shared network" />

              <StatCard label="Exposure" value={consultant.exposure_score || 0} subtext="Opposition risk" />

            </div>



            <div className="vs-banner" style={{ marginTop: 14 }}>

              <strong>AI Risk Narrative:</strong> {profile.narrative || consultant.risk_summary || "No risk narrative generated yet."}

            </div>

          </SectionCard>



          <div className="vs-grid-4">

            <StatCard label="Candidates" value={summary.candidate_count || 0} subtext="Mapped candidate links" />

            <StatCard label="Committees" value={summary.committee_count || 0} subtext={summary.top_committee || "Committee footprint"} />

            <StatCard label="States" value={summary.state_count || 0} subtext={(summary.states || []).join(", ") || "N/A"} />

            <StatCard label="Total Spend" value={money(summary.total_amount || consultant.total_fec_disbursements)} subtext={`${summary.transaction_count || 0} transactions`} />

          </div>



          <ContactCard consultant={consultant} onEnrich={enrichContact} enriching={enrichingContact} />



          <RiskFlags flags={profile.risk_flags || []} />



          <div className="vs-grid-2" style={{ alignItems: "start" }}>

            <MixPanel

              title="State Heatmap"

              subtitle="Where this consultant has the strongest mapped candidate footprint."

              rows={profile.state_heatmap || []}

              labelKey="state"

            />



            <MixPanel

              title="Service Mix"

              subtitle="Consultant service categories inferred from disbursement purpose and payee data."

              rows={profile.service_mix || []}

              labelKey="category"

            />

          </div>



          <div className="vs-grid-2" style={{ alignItems: "start" }}>

            <MixPanel

              title="Committee and PAC Footprint"

              subtitle="Committees linked to this consultant through FEC disbursements."

              rows={profile.committee_relationships || []}

              labelKey="committee_name"

            />



            <MixPanel

              title="Party Mix"

              subtitle="Party labels represented in mapped candidate relationships."

              rows={profile.party_mix || []}

              labelKey="party"

            />

          </div>



          <SharedNetworkPanel rows={profile.shared_network || []} />



          <TimelinePanel snapshots={profile.influence_timeline || []} />



          <SectionCard title="Candidate Relationship History" subtitle="FEC-derived consultant-to-candidate relationships and payment footprint.">

            <div className="vs-stack">

              {topRelationships.length ? topRelationships.map((row) => (

                <RelationshipRow key={row.id || `${row.candidate_id}-${row.committee_id}-${row.category}`} row={row} />

              )) : <EmptyState text="No relationships mapped for this consultant yet." />}

            </div>

          </SectionCard>

        </div>

      )}

    <SharedConsultantEvidencePanel kind="consultant" entityName={String(consultant?.name || consultant?.firm_name || "")} contextKey={String(id || "")} />
    </PageShell>

  );

}
