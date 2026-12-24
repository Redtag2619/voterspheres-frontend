import {readSpendPayload, spendStatus, spendMoney, spendGroupMetric, observedStateIndex, stateEvidence} from "../lib/vendorSpendMetrics.js";
import {savedVendorTask} from "../lib/vendorCardActions.js";
import {normalizeSpendGroup as normalizeVendorGroup} from "../lib/vendorSpendGroups.js";
import {useElectionCycle} from "../lib/useElectionCycle.js";
import {cycleOptions, initialCycle} from "../lib/electionCycleOptions.js";
import { useEffect, useMemo, useState } from "react";
import { ComposableMap, Geographies, Geography, Marker } from "react-simple-maps";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";

import PageShell from "../components/ui/PageShell";
import SectionCard from "../components/ui/SectionCard";
import StatCard from "../components/ui/StatCard";
import Badge from "../components/ui/Badge";
import EmptyState from "../components/ui/EmptyState";
import ResponsiveRow from "../components/ui/ResponsiveRow";

const US_TOPO_JSON = "https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json";

const COVERAGE_GROUPS = ["All", "Mail", "Digital", "Media", "Compliance", "Consulting", "Events"];

const STATE_NAME_TO_ABBR = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO",
  Connecticut: "CT", Delaware: "DE", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID",
  Illinois: "IL", Indiana: "IN", Iowa: "IA", Kansas: "KS", Kentucky: "KY", Louisiana: "LA",
  Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS",
  Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ",
  "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH",
  Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC",
  "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT", Virginia: "VA",
  Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY", "District of Columbia": "DC",
};

const STATE_ABBR_TO_NAME = Object.entries(STATE_NAME_TO_ABBR).reduce((acc, [name, abbr]) => {
  acc[abbr] = name;
  return acc;
}, {});

const STATE_CENTROIDS = {
  AL: [-86.8, 32.8], AK: [-152.4, 64.2], AZ: [-111.7, 34.3], AR: [-92.4, 34.9], CA: [-119.5, 37.2],
  CO: [-105.5, 39.0], CT: [-72.7, 41.6], DE: [-75.5, 39.0], FL: [-81.7, 27.8], GA: [-83.4, 32.7],
  HI: [-157.5, 20.9], ID: [-114.1, 44.2], IL: [-89.2, 40.0], IN: [-86.1, 40.0], IA: [-93.5, 42.1],
  KS: [-98.3, 38.5], KY: [-84.8, 37.8], LA: [-91.9, 31.2], ME: [-69.0, 45.3], MD: [-76.7, 39.0],
  MA: [-71.8, 42.3], MI: [-84.6, 44.3], MN: [-94.2, 46.3], MS: [-89.7, 32.7], MO: [-92.6, 38.5],
  MT: [-110.0, 46.9], NE: [-99.8, 41.5], NV: [-116.6, 39.3], NH: [-71.6, 43.7], NJ: [-74.7, 40.1],
  NM: [-106.1, 34.4], NY: [-75.0, 43.0], NC: [-79.4, 35.5], ND: [-100.5, 47.5], OH: [-82.8, 40.4],
  OK: [-97.5, 35.6], OR: [-120.5, 44.0], PA: [-77.7, 40.9], RI: [-71.5, 41.7], SC: [-80.9, 33.8],
  SD: [-100.2, 44.4], TN: [-86.4, 35.8], TX: [-99.3, 31.5], UT: [-111.7, 39.3], VT: [-72.7, 44.1],
  VA: [-78.7, 37.5], WA: [-120.7, 47.4], WV: [-80.6, 38.6], WI: [-89.6, 44.6], WY: [-107.6, 43.0], DC: [-77.0, 38.9],
};

function fmtMoneyShort(value) { return spendMoney(value); }
function normalizeState(value = "") {
  const raw = String(value || "").trim();
  const upper = raw.toUpperCase();
  if (STATE_ABBR_TO_NAME[upper]) return upper;
  return STATE_NAME_TO_ABBR[raw] || upper;
}
function coverageStatus() { return stateEvidence(null).status; }
async function loadFecVendorSpend(params = {}, options = {}) {
  if (typeof api.vendorFecSpend === "function") return api.vendorFecSpend(params, options);
  if (typeof api.get === "function") return api.get("/vendor-fec/spend", { params, timeout: 10000, signal:options.signal });
  return null;
}
function buildStateCoverage(data, vendors = [], group = "All") {
  const index = observedStateIndex(data,STATE_ABBR_TO_NAME,normalizeState);
  return Object.entries(STATE_ABBR_TO_NAME).map(([state,state_name])=>{
    const row = index.get(state);
    const loaded = vendors.filter(v=>normalizeState(v.state)===state &&
      (group==="All" || normalizeVendorGroup(v.category,v.services || v.description)===group));
    return {state,state_name,vendors:loaded,vendor_count:row?.vendor_count ?? null,
      categories:[...new Set(loaded.map(v=>normalizeVendorGroup(v.category,v.services || v.description)))],
      total_spend:row?.total_amount ?? null,transaction_count:row?.transaction_count ?? null,
      ...stateEvidence(row,index.has(state)&&!row)};
  }).sort((a,b)=>(b.coverage_score ?? -1)-(a.coverage_score ?? -1));
}
function VendorMiniRow({ vendor }) {
  const name = vendor.vendor_name || vendor.name || "Unnamed Vendor";
  const group = vendor.vendor_group || normalizeVendorGroup(vendor.category, vendor.services);
  return (
    <ResponsiveRow
      title={name}
      subtitle={`${group} | ${vendor.category || "Campaign Operations"}`}
      meta={[
        { label: "Payee spend (all its states)", value: fmtMoneyShort(vendor.contract_value ?? vendor.amount) },
        { label: "Transactions", value: vendor.transaction_count ?? "—" },
        { label: "Committees", value: vendor.committee_count || "â€”" },
      ]}
      right={<Badge tone="info">{group}</Badge>}
    />
  );
}
function StateCoverageRow({ state, onOpenCommandCenter, onOpenStateOps, onOpenExecutiveMap }) {
  return (
    <div className="vs-vendor-coverage-row">
      <ResponsiveRow
        title={`${state.state} - ${state.state_name}`}
        subtitle={`${state.status.label} | ${state.vendor_count ?? "—"} FEC payee groups | ${state.categories.length} loaded service groups`}
        meta={[
          { label: "Evidence index", value: state.coverage_score == null ? "—" : `${state.coverage_score}/100` },
          { label: "Spend", value: fmtMoneyShort(state.total_spend) },
          { label: "Transactions", value: state.transaction_count ?? "—" },
          { label: "Categories", value: state.categories.join(", ") || "No coverage" },
        ]}
        right={<Badge tone={state.status.tone}>{state.status.label}</Badge>}
      />
      <div className="vs-coverage-actions">
        <button type="button" className="vs-button vs-button-secondary" onClick={() => onOpenStateOps(state)}>State Operations</button>
        <button type="button" className="vs-button vs-button-secondary" onClick={() => onOpenExecutiveMap(state)}>Executive Map</button>
        <button type="button" className="vs-button" onClick={() => onOpenCommandCenter(state)}>Command Center</button>
      </div>
    </div>
  );
}
function GroupCard({ group, vendors = [], ready, summary, selected, onSelect }) {
  const metric = group === "All" ? {count:summary?.total_vendors,spend:summary?.total_spend} : spendGroupMetric(vendors,ready);
  return (
    <button type="button" className={`vs-group-card ${selected ? "is-selected" : ""}`} onClick={() => onSelect(group)}>
      <div><div className="vs-group-title">{group}</div><div className="vs-group-subtitle">{metric.count ?? "—"} {group==="All"?"matching payee groups":"loaded payee groups"}</div></div>
      <div className="vs-group-spend">{fmtMoneyShort(metric.spend)}</div><small>{group==="All"?"Full matching imports":"Loaded-row subtotal only"}</small>
      <Badge tone={vendors.length ? "active" : "default"}>{selected ? "Active View" : "Open"}</Badge>
    </button>
  );
}
function MapTooltip({ tooltip }) {
  if (!tooltip.visible || !tooltip.state) return null;
  const state = tooltip.state;
  return (
    <div className="vs-vendor-map-tooltip" style={{ left: tooltip.x + 14, top: tooltip.y + 14 }}>
      <div className="vs-tooltip-title">{state.state} - {state.state_name}</div>
      <div className="vs-tooltip-copy">{state.status.label} · {state.coverage_score == null ? "—" : `${state.coverage_score}/100 evidence index`}</div>
      <div className="vs-tooltip-grid"><span>FEC payee groups</span><strong>{state.vendor_count ?? "—"}</strong><span>Spend</span><strong>{fmtMoneyShort(state.total_spend)}</strong><span>Loaded detail groups</span><strong>{state.categories.length}</strong></div>
    </div>
  );
}

export default function VendorCoverageMap() {
  const navigate = useNavigate();
  const [result,setResult] = useState(null);
  const [cycle, setCycle] = useElectionCycle("VendorCoverageMap");
  const current = result?.cycle === String(cycle) ? result : null;
  const fecData = current?.data ?? null, loading = !current, error = current?.error || "";
  const fecRows = useMemo(()=>fecData?.results || [],[fecData]);
  const [selectedGroup, setSelectedGroup] = useState("All");
  const [selectedState, setSelectedState] = useState("PA");
  const [creating, setCreating] = useState(false);
  const [taskMessage, setTaskMessage] = useState("");
  const [tooltip, setTooltip] = useState({ visible: false, x: 0, y: 0, state: null });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setResult(null);
    setTooltip({visible:false,x:0,y:0,state:null});
    async function loadCoverage() {
      try {
        const data = await loadFecVendorSpend({cycle,limit:250,live:1},{signal:controller.signal});
        if(active) setResult({cycle:String(cycle),data:readSpendPayload(data,cycle)});
      } catch(err) {
        if(active) setResult({cycle:String(cycle),error:err?.response?.data?.error || err?.message || "FEC coverage unavailable."});
      }
    }
    loadCoverage();
    return ()=>{active=false;controller.abort();};
  },[cycle]);
  const allVendors = fecRows;

  const groupedVendorRows = useMemo(() => {
    const grouped = {};
    COVERAGE_GROUPS.forEach((group) => { grouped[group] = []; });
    allVendors.forEach((vendor) => {
      const group = normalizeVendorGroup(vendor.category, vendor.services);
      grouped.All.push(vendor);
      if (!grouped[group]) grouped[group] = [];
      grouped[group].push(vendor);
    });
    return grouped;
  }, [allVendors]);

  const stateCoverage = useMemo(() => buildStateCoverage(fecData, allVendors, selectedGroup), [fecData, allVendors, selectedGroup]);
  const stateCoverageByAbbr = useMemo(() => Object.fromEntries(stateCoverage.map((state) => [state.state, state])), [stateCoverage]);
  const selectedStateCoverage = useMemo(() => stateCoverage.find((state) => state.state === selectedState) || stateCoverage[0] || null, [stateCoverage, selectedState]);
  const gapStates = useMemo(() => stateCoverage.filter((state) => state.status.label === "Low evidence").slice(0, 12), [stateCoverage]);
  const thinStates = useMemo(() => stateCoverage.filter((state) => state.status.label === "Limited evidence").slice(0, 12), [stateCoverage]);
  const coveredStates = useMemo(() => stateCoverage.filter((state) => state.status.label === "Reported evidence"), [stateCoverage]);
  const totalSpend = fecData?.summary.total_spend;
  const geographicGroups = fecData?.summary.states_covered;
  const fecTotal = fecData?.summary.total_vendors;

  function showTooltip(event, state) { setTooltip({ visible: true, x: event.clientX, y: event.clientY, state }); }
  function hideTooltip() { setTooltip((prev) => ({ ...prev, visible: false })); }
  function openCommandCenter(state = selectedStateCoverage) {
    if (!state) return;
    const params = new URLSearchParams({ state: state.state, source: "vendor-coverage-map", coverage: state.status.label, score: state.coverage_score == null ? "" : String(state.coverage_score), group: selectedGroup });
    navigate(`/command-center?${params.toString()}`);
  }
  function openStateOperations(state = selectedStateCoverage) {
    if (!state) return;
    navigate(`/state-operations/${state.state}?source=vendor-coverage-map&group=${encodeURIComponent(selectedGroup)}`);
  }
  function openExecutiveMap(state = selectedStateCoverage) {
    if (!state) return;
    navigate(`/executive-operations-map?state=${state.state}&source=vendor-coverage-map&group=${encodeURIComponent(selectedGroup)}`);
  }
  async function createCoverageTask(state = selectedStateCoverage) {
    if (!state) return;
    try {
      setCreating(true);
      setTaskMessage(`Creating Command Center task for ${state.state} vendor coverage...`);
      if (typeof api.createTask !== "function") throw new Error("Task creation unavailable.");
      {
        const response = await api.createTask({
          title: `${state.state} ${selectedGroup} vendor coverage review`,
          description: `Review ${state.state_name}: ${state.status.label}; imported geographic aggregate (all service groups): ${state.vendor_count ?? "not observed"} payee groups. Verify supplier availability separately.`,
          source: "vendor_coverage_map",
          state: state.state,
          office: "Statewide",
          priority: state.status.label === "Low evidence" ? "high" : "medium",
          status: "open",
          assigned_to: "Operations",
          due_label: state.status.label === "Low evidence" ? "Today" : "This Week",
          metadata: { vendor_coverage_state: state.state, vendor_group: selectedGroup, evidence_scope:"matching_imported_geographic_groups" },
        });
        savedVendorTask(response);
      }
      setTaskMessage(`Command Center task created for ${state.state} vendor coverage.`);
    } catch (err) {
      setTaskMessage(err?.message || "Failed to create vendor coverage task.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <PageShell
      eyebrow="Vendor Coverage Map"
      title="National Vendor Coverage Command"
      description="Connect Vendor Network, State Operations, Executive Operations, and Command Center into one operational coverage workflow."
      tickerItems={[
        { label: "Imported payee groups", value: fecTotal ?? "—", dotClass: fecData ? "vs-live-dot-success" : "vs-live-dot-warning" },
        { label: "Reported geographic groups", value: geographicGroups ?? "—", dotClass: fecData ? "vs-live-dot-success" : "vs-live-dot-warning" },
        { label: "Data status", value: spendStatus(fecData,loading,error), dotClass: fecData ? "vs-live-dot" : "vs-live-dot-warning" },
        { label: "FEC Spend", value: fmtMoneyShort(totalSpend), dotClass: "vs-live-dot-warning" },
      ]}
    >
      <style>{`
        .vs-vendor-map-shell { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(360px, 0.75fr); gap: 18px; align-items: start; }
        .vs-map-frame { height: 500px; min-height: 500px; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 22px; background: radial-gradient(circle at 20% 0%, rgba(59,130,246,.14), transparent 34%), linear-gradient(135deg, rgba(15,23,42,.88), rgba(2,6,23,.72)); border: 1px solid rgba(148,163,184,.14); }
        .vs-group-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        .vs-group-card { border: 1px solid rgba(148,163,184,.16); border-radius: 20px; padding: 14px; background: linear-gradient(135deg, rgba(15,23,42,.82), rgba(15,23,42,.52)); color: var(--vs-text); cursor: pointer; text-align: left; display: grid; gap: 12px; min-height: 138px; transition: all 160ms ease; }
        .vs-group-card:hover, .vs-group-card.is-selected { border-color: rgba(96,165,250,.5); box-shadow: 0 0 0 1px rgba(96,165,250,.18), 0 18px 40px rgba(2,6,23,.25); transform: translateY(-1px); }
        .vs-group-title { font-size: 16px; font-weight: 900; letter-spacing: -.02em; }
        .vs-group-subtitle { margin-top: 5px; color: var(--vs-text-muted); font-size: 12px; }
        .vs-group-spend { font-size: 21px; font-weight: 950; letter-spacing: -.04em; }
        .vs-vendor-map-tooltip { position: fixed; z-index: 90; width: 260px; pointer-events: none; padding: 12px 14px; border-radius: 16px; background: rgba(2,6,23,.96); border: 1px solid rgba(148,163,184,.2); box-shadow: 0 18px 42px rgba(0,0,0,.38); color: var(--vs-text); }
        .vs-tooltip-title { font-weight: 900; font-size: 14px; }
        .vs-tooltip-copy { margin-top: 5px; font-size: 12px; color: var(--vs-text-muted); }
        .vs-tooltip-grid { display: grid; grid-template-columns: 1fr auto; gap: 5px 10px; margin-top: 10px; font-size: 12px; }
        .vs-tooltip-grid span { color: var(--vs-text-muted); }
        .vs-vendor-coverage-row { border: 1px solid rgba(148,163,184,.16); border-radius: 18px; background: linear-gradient(135deg, rgba(15,23,42,.78), rgba(15,23,42,.48)); overflow: hidden; }
        .vs-vendor-coverage-row .vs-responsive-row { border: 0; background: transparent; }
        .vs-coverage-actions { display: flex; gap: 8px; flex-wrap: wrap; padding: 0 16px 16px; }
        .vs-map-legend { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
        .vs-legend-item { display: inline-flex; align-items: center; gap: 7px; color: var(--vs-text-muted); font-size: 12px; font-weight: 800; }
        .vs-legend-swatch { width: 12px; height: 12px; border-radius: 999px; border: 1px solid rgba(255,255,255,.18); }
        @media (max-width: 1100px) { .vs-vendor-map-shell { grid-template-columns: 1fr; } .vs-group-grid { grid-template-columns: 1fr; } }
      `}</style>

      {error ? <div className="vs-banner vs-banner-danger">{error}</div> : null}
      {taskMessage ? <div className="vs-banner vs-live-banner-pulse">{taskMessage}</div> : null}
      <MapTooltip tooltip={{...tooltip,state:stateCoverageByAbbr[tooltip.state?.state]}} />

      <div className="vs-grid-4">
        <StatCard label="Imported FEC Payee Groups" value={fecTotal ?? "—"} delta={fecData ? `${fecRows.length} detail rows loaded · full matching count` : spendStatus(fecData,loading,error)} tone="up" />
        <StatCard label="Reported Geographic Groups" value={geographicGroups ?? "—"} delta="Raw geography groups · not readiness" tone="up" />
        <StatCard label="Data Status" value={spendStatus(fecData,loading,error)} delta="National completeness not certified" tone={fecData ? "up" : "down"} />
        <StatCard label="Imported FEC Spend" value={fmtMoneyShort(totalSpend)} delta={`${cycle} cycle · all matching imports`} tone="up" />
      </div>

      <SectionCard title="Coverage Controls" subtitle="Cycle changes the imported totals. Service group changes the loaded detail list only. Select a state for evidence review." right={<div className="vs-map-legend"><span className="vs-legend-item"><span className="vs-legend-swatch" style={{ background: "#166534" }} /> Reported evidence</span><span className="vs-legend-item"><span className="vs-legend-swatch" style={{ background: "#92400e" }} /> Limited evidence</span><span className="vs-legend-item"><span className="vs-legend-swatch" style={{ background: "#7f1d1d" }} /> Low evidence</span><span className="vs-legend-item"><span className="vs-legend-swatch" style={{ background: "#374151" }} /> Not observed</span></div>}>
        <div className="vs-grid-3">
          <select className="vs-input" value={selectedGroup} onChange={(event) => setSelectedGroup(event.target.value)}>{COVERAGE_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}</select>
          <select className="vs-input" value={selectedState} onChange={(event) => setSelectedState(event.target.value)}>{Object.entries(STATE_ABBR_TO_NAME).map(([abbr, name]) => <option key={abbr} value={abbr}>{abbr} - {name}</option>)}</select>
          <select className="vs-input" value={cycle} onChange={(event) => setCycle(event.target.value)}>{cycleOptions({historical:true, selected:cycle}).map(year => <option key={year} value={year}>{year} Cycle</option>)}</select>
        </div>
      </SectionCard>

      <SectionCard title="Vendor Spend Groups" subtitle="All uses full matching imports. Other groups show bounded loaded-row subtotals only.">
        <div className="vs-group-grid">{COVERAGE_GROUPS.map((group) => <GroupCard key={group} group={group} vendors={groupedVendorRows[group] || []} ready={Boolean(fecData)} summary={fecData?.summary} selected={selectedGroup === group} onSelect={setSelectedGroup} />)}</div>
      </SectionCard>

      <div className="vs-vendor-map-shell">
        <SectionCard title="U.S. Vendor Coverage Map" subtitle="Map uses all matching imported geographic aggregates, independent of the detail group selector. No national completeness or readiness claim." right={<Badge tone="info">{selectedGroup}</Badge>}>
          <div className="vs-map-frame">
            {loading ? <EmptyState text="Loading vendor coverage map..." /> : (
              <ComposableMap projection="geoAlbersUsa" projectionConfig={{ scale: 1040 }} style={{ width: "100%", maxWidth: "980px", height: "470px" }}>
                <Geographies geography={US_TOPO_JSON}>{({ geographies }) => geographies.map((geo) => {
                  const stateName = geo.properties?.name;
                  const abbr = STATE_NAME_TO_ABBR[stateName];
                  const state = abbr ? stateCoverageByAbbr[abbr] : null;
                  const status = state?.status || coverageStatus(0);
                  const isActive = selectedState === abbr;
                  return <Geography key={geo.rsmKey} geography={geo} onMouseEnter={(event) => { if (state) showTooltip(event, state); }} onMouseMove={(event) => { if (state) showTooltip(event, state); }} onMouseLeave={hideTooltip} onClick={() => { if (abbr) setSelectedState(abbr); }} style={{ default: { fill: status.fill, stroke: isActive ? "#f8fafc" : status.stroke, strokeWidth: isActive ? 1.8 : 0.85, outline: "none", cursor: "pointer" }, hover: { fill: status.fill, stroke: "#f8fafc", strokeWidth: 1.6, outline: "none", cursor: "pointer" }, pressed: { fill: status.fill, stroke: "#f8fafc", strokeWidth: 1.4, outline: "none" } }} />;
                })}</Geographies>
                {stateCoverage.filter((state) => state.coverage_score > 0 && STATE_CENTROIDS[state.state]).map((state) => {
                  const isActive = selectedState === state.state;
                  const coords = STATE_CENTROIDS[state.state];
                  return <Marker key={state.state} coordinates={coords}><circle r={isActive ? 8 : 5} fill="#f8fafc" stroke="#020617" strokeWidth={2} onMouseEnter={(event) => showTooltip(event, state)} onMouseMove={(event) => showTooltip(event, state)} onMouseLeave={hideTooltip} onClick={() => setSelectedState(state.state)} style={{ cursor: "pointer" }} /><text textAnchor="middle" y={-10} style={{ fontFamily: "inherit", fill: "#e5e7eb", fontSize: 9, fontWeight: 800, pointerEvents: "none" }}>{state.state}</text></Marker>;
                })}
              </ComposableMap>
            )}
          </div>
        </SectionCard>

        <div className="vs-stack">
          <SectionCard title={selectedStateCoverage ? `${selectedStateCoverage.state} Vendor Coverage` : "State Coverage Detail"} subtitle={selectedStateCoverage ? `${selectedStateCoverage.state_name} | all-group geographic aggregate | ${selectedStateCoverage.status.label}` : "Select a state on the map."} right={selectedStateCoverage ? <Badge tone={selectedStateCoverage.status.tone}>{selectedStateCoverage.coverage_score == null ? "—" : `${selectedStateCoverage.coverage_score}/100`}</Badge> : null}>
            {!selectedStateCoverage ? <EmptyState text="Select a state to inspect vendor coverage." /> : <div className="vs-stack"><div className="vs-grid-3"><StatCard label="FEC Payee Groups" value={selectedStateCoverage.vendor_count ?? "—"} delta="Geographic aggregate · all groups" tone="up" /><StatCard label="Imported Spend" value={fmtMoneyShort(selectedStateCoverage.total_spend)} delta="Geographic aggregate · all groups" tone="up" /><StatCard label="Loaded Detail Groups" value={selectedStateCoverage.categories.length} delta={selectedStateCoverage.categories.join(", ") || "No categories"} tone="up" /></div><div className="vs-grid-2"><button type="button" className="vs-button vs-button-secondary" onClick={() => openStateOperations(selectedStateCoverage)}>Open State Operations</button><button type="button" className="vs-button vs-button-secondary" onClick={() => openExecutiveMap(selectedStateCoverage)}>Open Executive Map</button></div><button type="button" className="vs-button" onClick={() => openCommandCenter(selectedStateCoverage)}>Send State to Command Center</button><button type="button" className="vs-button vs-button-secondary" disabled={creating} onClick={() => createCoverageTask(selectedStateCoverage)}>{creating ? "Creating Task..." : "Create Coverage Task"}</button></div>}
          </SectionCard>
          <SectionCard title="Loaded Payee Details" subtitle="Selected group and assigned display state; payee spend may span states." right={<Badge tone="accent">{selectedStateCoverage?.vendors?.length || 0} vendors</Badge>}>
            <div className="vs-stack">{!selectedStateCoverage?.vendors?.length ? <EmptyState text="No vendor records available for this state/group." /> : selectedStateCoverage.vendors.slice(0, 8).map((vendor, index) => <VendorMiniRow key={vendor.id || vendor.vendor_id || `${vendor.vendor_name}-${index}`} vendor={vendor} />)}</div>
          </SectionCard>
        </div>
      </div>

      <div className="vs-grid-2">
        <SectionCard title="Low Reported Evidence" subtitle="Few reported payee names, not established operational gaps." right={<Badge tone={gapStates.length ? "danger" : "active"}>{fecData ? gapStates.length : "—"} shown</Badge>}>
          <div className="vs-stack">{!gapStates.length ? <EmptyState text="No low-evidence geographic groups shown. Missing imports do not establish coverage." /> : gapStates.map((state) => <StateCoverageRow key={state.state} state={state} onOpenCommandCenter={openCommandCenter} onOpenStateOps={openStateOperations} onOpenExecutiveMap={openExecutiveMap} />)}</div>
        </SectionCard>
        <SectionCard title="Limited Reported Evidence" subtitle="Intermediate evidence depth in returned geography groups." right={<Badge tone={thinStates.length ? "demo" : "active"}>{fecData ? thinStates.length : "—"} shown</Badge>}>
          <div className="vs-stack">{!thinStates.length ? <EmptyState text="No intermediate-evidence geographic groups shown." /> : thinStates.map((state) => <StateCoverageRow key={state.state} state={state} onOpenCommandCenter={openCommandCenter} onOpenStateOps={openStateOperations} onOpenExecutiveMap={openExecutiveMap} />)}</div>
        </SectionCard>
      </div>
    </PageShell>
  );
}
