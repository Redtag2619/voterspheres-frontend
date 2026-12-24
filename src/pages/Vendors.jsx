import SourcedVendorProfiles from '../components/vendors/SourcedVendorProfiles.jsx';
import {readSpendPayload, spendStatus, spendMoney, spendGroupMetric, observedStateIndex, stateEvidence} from "../lib/vendorSpendMetrics.js";
import VendorOpportunityAction from "../components/vendors/VendorOpportunityAction.jsx";
import {savedVendorTask,vendorTaskHref,revealVendorGraph} from "../lib/vendorCardActions.js";
import VendorSpendGroupDetails from "../components/vendors/VendorSpendGroupDetails.jsx";
import {normalizeSpendGroup as normalizeVendorGroup,spendGroupDetails} from "../lib/vendorSpendGroups.js";
import SharedConsultantEvidencePanel from "../components/consultants/SharedConsultantEvidencePanel.jsx";
import {cycleOptions, initialCycle} from "../lib/electionCycleOptions.js";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
} from "react-simple-maps";
import { api } from "../services/api";

import PageShell from "../components/ui/PageShell";
import SectionCard from "../components/ui/SectionCard";
import StatCard from "../components/ui/StatCard";
import Badge from "../components/ui/Badge";
import EmptyState from "../components/ui/EmptyState";
import ResponsiveRow from "../components/ui/ResponsiveRow";
import PoliticalGraphContextPanel from "../components/graph/PoliticalGraphContextPanel";
import ExecutivePageNav from "../components/ui/ExecutivePageNav";
import CollapsibleSection from "../components/ui/CollapsibleSection";
import BackToTopButton from "../components/ui/BackToTopButton";
import ShowMoreList from "../components/ui/ShowMoreList";

const US_TOPO_JSON =
  "https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json";

const VENDOR_GROUPS = [
  "Mail",
  "Digital",
  "Media",
  "Compliance",
  "Consulting",
  "Events",
];

const MAP_GROUPS = ["All", ...VENDOR_GROUPS];

const STATE_NAME_TO_ABBR = {
  Alabama: "AL",
  Alaska: "AK",
  Arizona: "AZ",
  Arkansas: "AR",
  California: "CA",
  Colorado: "CO",
  Connecticut: "CT",
  Delaware: "DE",
  Florida: "FL",
  Georgia: "GA",
  Hawaii: "HI",
  Idaho: "ID",
  Illinois: "IL",
  Indiana: "IN",
  Iowa: "IA",
  Kansas: "KS",
  Kentucky: "KY",
  Louisiana: "LA",
  Maine: "ME",
  Maryland: "MD",
  Massachusetts: "MA",
  Michigan: "MI",
  Minnesota: "MN",
  Mississippi: "MS",
  Missouri: "MO",
  Montana: "MT",
  Nebraska: "NE",
  Nevada: "NV",
  "New Hampshire": "NH",
  "New Jersey": "NJ",
  "New Mexico": "NM",
  "New York": "NY",
  "North Carolina": "NC",
  "North Dakota": "ND",
  Ohio: "OH",
  Oklahoma: "OK",
  Oregon: "OR",
  Pennsylvania: "PA",
  "Rhode Island": "RI",
  "South Carolina": "SC",
  "South Dakota": "SD",
  Tennessee: "TN",
  Texas: "TX",
  Utah: "UT",
  Vermont: "VT",
  Virginia: "VA",
  Washington: "WA",
  "West Virginia": "WV",
  Wisconsin: "WI",
  Wyoming: "WY",
  "District of Columbia": "DC",
};

const STATE_ABBR_TO_NAME = Object.entries(STATE_NAME_TO_ABBR).reduce(
  (acc, [name, abbr]) => {
    acc[abbr] = name;
    return acc;
  },
  {}
);

const STATE_CENTROIDS = {
  AL: [-86.8, 32.8],
  AK: [-152.4, 64.2],
  AZ: [-111.7, 34.3],
  AR: [-92.4, 34.9],
  CA: [-119.5, 37.2],
  CO: [-105.5, 39.0],
  CT: [-72.7, 41.6],
  DE: [-75.5, 39.0],
  FL: [-81.7, 27.8],
  GA: [-83.4, 32.7],
  HI: [-157.5, 20.9],
  ID: [-114.1, 44.2],
  IL: [-89.2, 40.0],
  IN: [-86.1, 40.0],
  IA: [-93.5, 42.1],
  KS: [-98.3, 38.5],
  KY: [-84.8, 37.8],
  LA: [-91.9, 31.2],
  ME: [-69.0, 45.3],
  MD: [-76.7, 39.0],
  MA: [-71.8, 42.3],
  MI: [-84.6, 44.3],
  MN: [-94.2, 46.3],
  MS: [-89.7, 32.7],
  MO: [-92.6, 38.5],
  MT: [-110.0, 46.9],
  NE: [-99.8, 41.5],
  NV: [-116.6, 39.3],
  NH: [-71.6, 43.7],
  NJ: [-74.7, 40.1],
  NM: [-106.1, 34.4],
  NY: [-75.0, 43.0],
  NC: [-79.4, 35.5],
  ND: [-100.5, 47.5],
  OH: [-82.8, 40.4],
  OK: [-97.5, 35.6],
  OR: [-120.5, 44.0],
  PA: [-77.7, 40.9],
  RI: [-71.5, 41.7],
  SC: [-80.9, 33.8],
  SD: [-100.2, 44.4],
  TN: [-86.4, 35.8],
  TX: [-99.3, 31.5],
  UT: [-111.7, 39.3],
  VT: [-72.7, 44.1],
  VA: [-78.7, 37.5],
  WA: [-120.7, 47.4],
  WV: [-80.6, 38.6],
  WI: [-89.6, 44.6],
  WY: [-107.6, 43.0],
  DC: [-77.0, 38.9],
};

const BASELINE_GROUPS = {
  AK: ["Digital", "Compliance", "Consulting"],
  AL: ["Mail", "Media", "Compliance", "Consulting"],
  AR: ["Mail", "Compliance", "Consulting"],
  AZ: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  CA: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  CO: ["Digital", "Media", "Compliance", "Consulting", "Events"],
  CT: ["Digital", "Compliance", "Consulting"],
  DC: ["Digital", "Media", "Compliance", "Consulting", "Events"],
  DE: ["Digital", "Compliance", "Consulting"],
  FL: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  GA: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  HI: ["Digital", "Compliance", "Consulting", "Events"],
  IA: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  ID: ["Mail", "Digital", "Compliance", "Consulting"],
  IL: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  IN: ["Mail", "Digital", "Media", "Compliance", "Consulting"],
  KS: ["Mail", "Digital", "Compliance", "Consulting"],
  KY: ["Mail", "Digital", "Media", "Compliance", "Consulting"],
  LA: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  MA: ["Digital", "Media", "Compliance", "Consulting", "Events"],
  MD: ["Digital", "Media", "Compliance", "Consulting", "Events"],
  ME: ["Mail", "Digital", "Compliance", "Consulting"],
  MI: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  MN: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  MO: ["Mail", "Digital", "Media", "Compliance", "Consulting"],
  MS: ["Mail", "Compliance", "Consulting"],
  MT: ["Mail", "Digital", "Compliance", "Consulting"],
  NC: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  ND: ["Mail", "Compliance", "Consulting"],
  NE: ["Mail", "Digital", "Compliance", "Consulting"],
  NH: ["Mail", "Digital", "Media", "Compliance", "Consulting"],
  NJ: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  NM: ["Mail", "Digital", "Compliance", "Consulting"],
  NV: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  NY: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  OH: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  OK: ["Mail", "Digital", "Compliance", "Consulting"],
  OR: ["Digital", "Media", "Compliance", "Consulting", "Events"],
  PA: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  RI: ["Digital", "Compliance", "Consulting"],
  SC: ["Mail", "Digital", "Media", "Compliance", "Consulting"],
  SD: ["Mail", "Compliance", "Consulting"],
  TN: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  TX: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  UT: ["Mail", "Digital", "Media", "Compliance", "Consulting"],
  VA: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  VT: ["Digital", "Compliance", "Consulting"],
  WA: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  WI: ["Mail", "Digital", "Media", "Compliance", "Consulting", "Events"],
  WV: ["Mail", "Compliance", "Consulting"],
  WY: ["Mail", "Compliance", "Consulting"],
};

function fmtMoney(value) {
  return value == null || value === "" || !Number.isFinite(Number(value)) ? "—" : spendMoney(Number(value));
}

function fmtMoneyShort(value) {
  if (value == null || value === "") return "—";
  const amount = Number(value);
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(1)}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1000) return `$${Math.round(amount / 1000)}K`;
  return fmtMoney(amount);
}

function normalizeList(data, keys = []) {
  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  return data?.results || data?.vendors || data?.rows || [];
}

function normalizeState(value = "") {
  const raw = String(value || "").trim();
  const upper = raw.toUpperCase();
  if (STATE_ABBR_TO_NAME[upper]) return upper;
  return STATE_NAME_TO_ABBR[raw] || "";
}


function severityTone(value) {
  const v = String(value || "").toLowerCase();
  if (v === "high" || v === "critical" || v === "elevated") return "danger";
  if (v === "medium" || v === "watch") return "demo";
  return "accent";
}

function performanceTone(score) {
  const next = Number(score || 0);
  if (next >= 85) return "accent";
  if (next >= 70) return "demo";
  return "danger";
}

function performanceLabel(score) {
  const next = Number(score || 0);
  if (next >= 85) return "Strong";
  if (next >= 70) return "Watch";
  return "Risk";
}

function sourceLabel(value, category) {
  if (value === "sourced_company_directory") return category === "Political organization" ? "Sourced political organization - payee identity not linked" : "Sourced contact profile - payee identity not linked";
  if (value === "fec_schedule_b") return "FEC Schedule B";
  if (value === "modeled_baseline") return "Modeled Baseline";
  return value || "Database";
}

function coverageStatus() {
  return stateEvidence(null).status;
}

function baselineVendorForState(state, group) {
  return {
    id: `baseline-${state}-${group}`,
    vendor_id: `baseline-${state}-${group}`,
    name: `${STATE_ABBR_TO_NAME[state]} ${group} Coverage`,
    vendor_name: `${STATE_ABBR_TO_NAME[state]} ${group} Coverage`,
    state,
    primary_state: state,
    category: group,
    services: `${group} vendor coverage modeled from VoterSpheres national execution baseline.`,
    description: `${group} vendor coverage modeled from VoterSpheres national execution baseline.`,
    contract_value: 0,
    transaction_count: 0,
    committee_count: 0,
    status: "modeled",
    source: "modeled_baseline",
    committee_clients: "",
  };
}

function buildStateCoverage(data, fecRows = [], selectedGroup = "All") {
  const index = observedStateIndex(data, STATE_ABBR_TO_NAME, normalizeState);
  return Object.entries(STATE_ABBR_TO_NAME).map(([state, state_name]) => {
    const aggregate = index.get(state);
    const baseline_groups = BASELINE_GROUPS[state] || [];
    const modeledRows = baseline_groups.filter(g => selectedGroup === "All" || g === selectedGroup)
      .map(group => baselineVendorForState(state, group));
    const loaded = fecRows.filter(v => normalizeState(v.state) === state &&
      (selectedGroup === "All" || normalizeVendorGroup(v.category,v.services || v.description) === selectedGroup));
    const evidence = stateEvidence(aggregate, index.has(state) && !aggregate);
    return {state,state_name,baseline_groups,vendors:[...loaded,...modeledRows],
      vendor_count:loaded.length,live_vendor_count:aggregate?.vendor_count ?? null,
      categories:[...new Set(loaded.map(v=>normalizeVendorGroup(v.category,v.services || v.description)))],
      total_spend:aggregate?.total_amount ?? null,transaction_count:aggregate?.transaction_count ?? null,
      ...evidence,modeled:!aggregate};
  }).sort((a,b)=>(b.coverage_score ?? -1)-(a.coverage_score ?? -1));
}

function getActionKey(action = {}, fallback = "") {
  const key=String(action.id || `${action.state || "National"}-${action.title || fallback || "vendor-action"}`);
  return action.cycle ? `${key}-cycle-${action.cycle}` : key;
}

function getInitialUrlParams() {
  if (typeof window === "undefined") return { state: "", source: "" };
  const params = new URLSearchParams(window.location.search);
  return {
    state: params.get("state") || "",
    source: params.get("source") || "",
  };
}

function updateUrlState(state) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (state) url.searchParams.set("state", state);
  else url.searchParams.delete("state");
  if (!url.searchParams.get("source")) url.searchParams.set("source", "vendor-network");
  window.history.replaceState({}, "", `${url.pathname}${url.search}`);
}

function statesMatch(a, b) {
  const left = String(a || "").trim().toLowerCase();
  const right = String(b || "").trim().toLowerCase();
  return Boolean(left && right && left === right);
}

function goToCommandCenter(params = {}) {
  const query = new URLSearchParams();
  if (params.vendor) query.set("vendor", params.vendor);
  if (params.state) query.set("state", params.state);
  if (params.coverage) query.set("coverage", params.coverage);
  if (params.score) query.set("score", params.score);
  if (params.group) query.set("group", params.group);
  query.set("source", params.source || "vendor-network");
  const queryString = query.toString();
  window.location.href = (queryString ? `/command-center?${queryString}` : "/command-center") + "#command-execution-section";
}

function goToStateOperations(state, group = "All") {
  if (!state) return;
  window.location.href = `/state-operations/${state}?source=vendor-network&group=${encodeURIComponent(group)}`;
}

function goToExecutiveMap(state, group = "All") {
  if (!state) return;
  window.location.href = `/executive-operations-map?state=${encodeURIComponent(state)}&source=vendor-network&group=${encodeURIComponent(group)}`;
}

async function loadFecVendorSpend(params = {}, options = {}) {
  if (typeof api.vendorFecSpend === "function") {
    return api.vendorFecSpend(params, options);
  }

  if (typeof api.get === "function") {
    const response = await api.get("/vendor-fec/spend", {
      params,
      timeout: 10000,
      signal: options.signal,
    });
    return response?.data || response;
  }

  return null;
}


function VendorRow({ vendor, cycle, taskState, highlighted = false, onCreateCommandTask, onInspectVendor }) {
  const name = vendor.name || vendor.vendor_name || "Unnamed Vendor";
  const category = vendor.category || "Campaign Vendor";
  const state = vendor.state || vendor.primary_state || "Unknown";
  const services =
    vendor.services ||
    vendor.capabilities ||
    vendor.description ||
    (vendor.source === "sourced_company_directory" ? "Public business contact profile; see listed website for services." : "Campaign operations and political services");
  const group = normalizeVendorGroup(category, services);
  const isModeled = vendor.source === "modeled_baseline";

  return (
    <div
      className={`vs-premium-row-card ${
        highlighted ? "is-highlighted-vendor" : ""
      }`}
    >
      <ResponsiveRow
        title={name}
        subtitle={`${state} | ${group} | ${category} | ${sourceLabel(vendor.source, vendor.category)}`}
        meta={[
          { label: "Reported location", value: vendor.coverage_area || state || "—" },
          { label: "Spend / Contract", value: isModeled ? "Modeled" : vendor.source === "sourced_company_directory" ? "Not recorded" : fmtMoney(vendor.contract_value ?? vendor.fec_contract_value) },
          { label: "Transactions", value: isModeled ? "Baseline" : vendor.transaction_count || vendor.fec_transaction_count || "—" },
          { label: "Services", value: services },
        ]}
        right={
          <div className="vs-inline-actions">
            {highlighted ? <Badge tone="demo">Task Match</Badge> : null}
            <Badge tone="info">{group}</Badge>
            <Badge tone={isModeled ? "demo" : "accent"}>{isModeled ? "Modeled" : vendor.status || "active"}</Badge>
          </div>
        }
      />

      <div className="vs-vendor-source-strip">
        {vendor.committee_clients ? (
          <span>
            Committee clients: {String(vendor.committee_clients).split(",").slice(0, 4).join(", ")}
          </span>
        ) : (
          <span>{isModeled ? "Modeled national coverage baseline until live FEC records are available." : "Committee clients unavailable from current record."}</span>
        )}

        <div className="vs-vendor-row-actions">
          <VendorOpportunityAction vendor={vendor} cycle={cycle} />
          <button
            type="button"
            className="vs-button vs-button-secondary"
            onClick={() => goToCommandCenter({ vendor: name, state })}
          >
            Open in Command Center
          </button>

          <button
            type="button"
            className="vs-button vs-button-secondary"
            onClick={() => onInspectVendor?.(vendor)}
          >
            Graph
          </button>

          <button
            type="button"
            className="vs-button"
            disabled={taskState?.pending}
            aria-busy={Boolean(taskState?.pending)}
            onClick={() => onCreateCommandTask?.({
              title: `Review ${name}`,
              detail: services,
              state,
              owner: "Operations",
              priority: isModeled ? "High" : "Medium",
              vendor_name: name,
              cycle,
            })}
          >
            {taskState?.pending ? "Creating task..." : "Create Command Task"}
          </button>
          {taskState?.error ? <span role="alert" style={{overflowWrap:"anywhere"}}>{taskState.error}</span> : null}
        </div>
      </div>
    </div>
  );
}

function VendorGroupCard({ group, vendors = [], ready, selected, expanded, onOpenGroup }) {
  const metric = spendGroupMetric(vendors, ready);
  return (
    <button
      type="button"
      className={`vs-vendor-group-card ${selected ? "is-active" : ""}`}
      aria-expanded={Boolean(expanded)}
      aria-controls="vendors-spend-group-details"
      onClick={() => onOpenGroup(group)}
    >
      <div>
        <div className="vs-vendor-group-title">{group}</div>
        <div className="vs-vendor-group-subtitle">
          {metric.count ?? "—"} loaded FEC payee groups
        </div>
      </div>

      <div className="vs-vendor-group-money">{fmtMoneyShort(metric.spend)}</div>
      <small>Loaded-row subtotal · open details</small>

      <div className="vs-vendor-group-meta">
        <Badge tone={vendors.length ? "active" : "default"}>
          {!ready ? "Awaiting data" : vendors.length ? "Loaded" : "No loaded matches"}
        </Badge>
        <Badge tone="info">Not a full-group total</Badge>
      </div>
    </button>
  );
}

function StateCoverageRow({ item, selectedGroup, onCreateTask }) {
  return (
    <div className="vs-vendor-coverage-row">
      <ResponsiveRow
        title={`${item.state} - ${item.state_name}`}
        subtitle={`${item.status.label} | ${item.live_vendor_count ?? "—"} FEC payee groups | ${item.vendor_count} loaded detail rows`}
        meta={[
          { label: "Evidence index", value: item.coverage_score == null ? "—" : `${item.coverage_score}/100` },
          { label: "Imported spend", value: fmtMoney(item.total_spend) },
          { label: "Imported transactions", value: item.transaction_count ?? "—" },
          { label: "Loaded service groups", value: item.categories.join(", ") || "None loaded" },
        ]}
        right={<Badge tone={item.status.tone}>{item.status.label}</Badge>}
      />

      <div className="vs-coverage-actions">
        <button type="button" className="vs-button vs-button-secondary" onClick={() => goToStateOperations(item.state, selectedGroup)}>
          State Operations
        </button>
        <button type="button" className="vs-button vs-button-secondary" onClick={() => goToExecutiveMap(item.state, selectedGroup)}>
          Executive Map
        </button>
        <button
          type="button"
          className="vs-button"
          onClick={() =>
            goToCommandCenter({
              state: item.state,
              coverage: item.status.label,
              score: item.coverage_score == null ? "" : String(item.coverage_score),
              group: selectedGroup,
              source: "vendor-network",
            })
          }
        >
          Command Center
        </button>
        <button type="button" className="vs-button vs-button-secondary" onClick={() => onCreateTask(item)}>
          Create Evidence Review Task
        </button>
      </div>
    </div>
  );
}

function RiskRow({ item }) {
  const severity = item.severity || item.priority || "Medium";

  return (
    <div className={`vs-premium-row-card ${severity === "High" ? "is-elevated" : ""}`}>
      <ResponsiveRow
        title={item.title || "Vendor intelligence signal"}
        subtitle={item.detail || "Review vendor coverage and operational readiness."}
        meta={[
          { label: "Severity", value: severity },
          { label: "State", value: item.state || "National" },
        ]}
        right={<Badge tone={severityTone(severity)}>{severity}</Badge>}
      />
    </div>
  );
}

function PerformanceRow({ item }) {
  const score = Number(item.overall_score || 0);
  const onTime = Number(item.on_time_score || 0);
  const reliability = Number(item.reliability_score || 0);
  const risk = Number(item.risk_score || 0);
  const totalJobs = Number(item.total_jobs || item.transaction_count || 0);

  return (
    <div className={`vs-premium-row-card ${score < 70 ? "is-elevated" : ""}`}>
      <ResponsiveRow
        title={item.vendor_name || item.name || "Unnamed Vendor"}
        subtitle={`${item.state || "National"} | ${totalJobs} FEC spend record${totalJobs === 1 ? "" : "s"}`}
        meta={[
          { label: "Overall", value: `${score}%` },
          { label: "On-Time", value: `${onTime}%` },
          { label: "Reliability", value: `${reliability}%` },
          { label: "Risk", value: `${risk}%` },
          { label: "Spend", value: fmtMoney(item.contract_value || 0) },
        ]}
        right={<Badge tone={performanceTone(score)}>{performanceLabel(score)}</Badge>}
      />
    </div>
  );
}

function ResolvedGapRow({ item }) {
  return (
    <div className="vs-premium-row-card is-resolved-gap">
      <ResponsiveRow
        title={item.title || `${item.state || "State"} vendor gap resolved`}
        subtitle={item.detail || "This vendor coverage gap has been resolved by a completed task."}
        meta={[
          { label: "State", value: item.state || "National" },
          { label: "Score", value: item.coverage_score ?? "—" },
          { label: "Status", value: "Resolved" },
        ]}
        right={<Badge tone="active">Resolved by Task</Badge>}
      />
    </div>
  );
}

function ActionTaskRow({ action, onCreateTask, creating, taskExists }) {
  const severity = action.priority || action.severity || "Medium";

  return (
    <div className={`vs-premium-row-card ${severity === "High" ? "is-elevated" : "is-action"}`}>
      <ResponsiveRow
        title={action.title || "Review vendor coverage"}
        subtitle={action.detail || "Generated by vendor scoring."}
        meta={[
          { label: "Owner", value: action.owner || "Operations" },
          { label: "Due", value: action.due || "This Week" },
          { label: "State", value: action.state || "National" },
        ]}
        right={
          taskExists ? (
            <Badge tone="demo">Task Exists</Badge>
          ) : (
            <button
              type="button"
              className="vs-decision-btn deploy"
              disabled={creating}
              onClick={() => onCreateTask(action)}
            >
              {creating ? "Creating..." : "Create Task"}
            </button>
          )
        }
      />
    </div>
  );
}

function SpendCategoryRow({ item }) {
  return (
    <div className="vs-premium-row-card">
      <ResponsiveRow
        title={item.category || "Campaign Operations"}
        subtitle={`${item.vendor_count || 0} vendors | ${item.transaction_count || 0} transactions`}
        meta={[
          { label: "Total Spend", value: fmtMoney(item.total_amount || 0) },
          { label: "Source", value: "FEC Schedule B" },
        ]}
        right={<Badge tone="info">{fmtMoney(item.total_amount || 0)}</Badge>}
      />
    </div>
  );
}

function VendorMiniRow({ vendor,cycle }) {
  const name = vendor.vendor_name || vendor.name || "Unnamed Vendor";
  const group = vendor.vendor_group || normalizeVendorGroup(vendor.category, vendor.services || vendor.description);
  const isModeled = vendor.source === "modeled_baseline";

  return (
    <ResponsiveRow
      title={name}
      subtitle={`${group} | ${sourceLabel(vendor.source, vendor.category)}`}
      meta={[
        { label: "Payee spend (may span states)", value: isModeled ? "Modeled" : vendor.source === "sourced_company_directory" ? "Not recorded" : fmtMoney(vendor.contract_value ?? vendor.fec_contract_value ?? vendor.amount) },
        { label: "Transactions", value: isModeled ? "Baseline" : vendor.source === "sourced_company_directory" ? "Not linked" : vendor.transaction_count ?? vendor.fec_transaction_count ?? "—" },
        { label: "Committees", value: vendor.committee_count || "—" },
      ]}
      right={<div style={{display:"grid",gap:8}}><Badge tone={isModeled ? "demo" : "info"}>{group}</Badge><VendorOpportunityAction vendor={vendor} cycle={cycle} /></div>}
    />
  );
}

function MapTooltip({ tooltip }) {
  if (!tooltip.visible || !tooltip.state) return null;

  const state = tooltip.state;

  return (
    <div
      className="vs-vendor-map-tooltip"
      style={{
        left: tooltip.x + 14,
        top: tooltip.y + 14,
      }}
    >
      <div className="vs-tooltip-title">
        {state.state} - {state.state_name}
      </div>
      <div className="vs-tooltip-copy">
        {state.status.label} · {state.coverage_score == null ? "—" : `${state.coverage_score}/100 evidence index`}
      </div>
      <div className="vs-tooltip-grid">
        <span>FEC payee groups</span>
        <strong>{state.live_vendor_count ?? "—"}</strong>
        <span>Loaded detail rows</span>
        <strong>{state.vendor_count}</strong>
        <span>Imported spend</span>
        <strong>{fmtMoney(state.total_spend)}</strong>
        <span>Loaded service groups</span>
        <strong>{state.categories.length}</strong>
      </div>
    </div>
  );
}

function VendorExecutiveHeader({
  directoryCount, fecData, fecLoading, fecError, gapCount, strongPerformanceCount,
  riskPerformanceCount, selectedGroup, dispatchVendorAlerts,
}) {
  const status = spendStatus(fecData, fecLoading, fecError);
  const fecSummary = fecData?.summary;
  return (
    <div className="vendors-exec-ribbon" id="vendors-overview">
      <div className="vendors-exec-copy">
        <span>Vendor network · FEC spending</span>
        <strong>{status}</strong>
        <p>
          Imported Schedule B spending for the current cycle, search, state and category filters. National completeness is not certified.
        </p>

        <div className="vendors-exec-badges">
          <Badge tone="info">{directoryCount ?? "—"} directory rows loaded</Badge>
          <Badge tone="info">{fecSummary?.states_covered ?? "—"} geographic groups</Badge>
          <Badge tone="accent">{gapCount ?? "—"} reported gaps</Badge>
          <Badge tone="info">{riskPerformanceCount ?? "—"} risk ratings</Badge>
          <Badge tone="accent">{selectedGroup || "All"} detail group</Badge>
        </div>
      </div>

      <div className="vendors-exec-grid">
        <div>
          <span>Imported FEC payee groups</span>
          <strong>{fecSummary?.total_vendors ?? "—"}</strong>
        </div>
        <div>
          <span>Imported FEC spend</span>
          <strong>{fmtMoney(fecSummary?.total_spend)}</strong>
        </div>
        <div>
          <span>Strong ratings</span>
          <strong>{strongPerformanceCount ?? "—"}</strong>
        </div>
        <div>
          <span>Data Status</span>
          <strong>{status}</strong>
        </div>
      </div>

      <div className="vendors-exec-actions">
        <button type="button" onClick={dispatchVendorAlerts}>
          Dispatch Vendor Alerts
        </button>
        <button type="button" onClick={() => document.getElementById("vendors-map")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
          Coverage Map
        </button>
        <button type="button" onClick={() => document.getElementById("vendors-directory")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
          Vendor Directory
        </button>
        <button type="button" onClick={() => goToCommandCenter({ source: "vendor-network" })}>
          Command Center
        </button>
      </div>
    </div>
  );
}

function VendorExecutiveActionCenter({
  selectedStateCoverage,
  selectedGroup,
  activeVendor,
  createCoverageTask,
  createVendorTask,
}) {
  const vendorName = activeVendor?.vendor_name || activeVendor?.name || "";

  return (
    <div className="vendors-action-center">
      <button
        type="button"
        onClick={() =>
          selectedStateCoverage
            ? goToCommandCenter({
                state: selectedStateCoverage.state,
                coverage: selectedStateCoverage.status?.label,
                score: selectedStateCoverage.coverage_score == null ? "" : String(selectedStateCoverage.coverage_score),
                group: selectedGroup,
                source: "vendor-network",
              })
            : goToCommandCenter({ source: "vendor-network" })
        }
      >
        Open Command Center
      </button>

      <button
        type="button"
        disabled={!selectedStateCoverage}
        onClick={() => selectedStateCoverage && goToStateOperations(selectedStateCoverage.state, selectedGroup)}
      >
        State Operations
      </button>

      <button
        type="button"
        disabled={!selectedStateCoverage}
        onClick={() => selectedStateCoverage && goToExecutiveMap(selectedStateCoverage.state, selectedGroup)}
      >
        Executive Map
      </button>

      <button
        type="button"
        disabled={!selectedStateCoverage}
        onClick={() => selectedStateCoverage && createCoverageTask(selectedStateCoverage)}
      >
        Create Coverage Task
      </button>

      <button
        type="button"
        disabled={!activeVendor}
        onClick={() =>
          activeVendor &&
          createVendorTask({
            title: `Review ${vendorName}`,
            detail:
              activeVendor.services ||
              activeVendor.capabilities ||
              activeVendor.description ||
              "Campaign operations and political services",
            state: activeVendor.state || activeVendor.primary_state || "National",
            owner: "Operations",
            priority: activeVendor.source === "modeled_baseline" ? "High" : "Medium",
            vendor_name: vendorName,
          })
        }
      >
        Create Vendor Task
      </button>
    </div>
  );
}

export default function Vendors() {
  const initialUrl = getInitialUrlParams();
  const vendorDirectoryRef = useRef(null);
  const groupDetailsRef = useRef(null);
  const [groupDetailsOpen, setGroupDetailsOpen] = useState(false);
  const [groupDetailsRequest, setGroupDetailsRequest] = useState(0);
  useEffect(() => {
    if (!groupDetailsOpen) return;
    groupDetailsRef.current?.focus({preventScroll:true});
    groupDetailsRef.current?.scrollIntoView({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  }, [groupDetailsOpen, groupDetailsRequest]);
  function openSpendGroup(group) {
    setSelectedGroup(group);
    setGroupDetailsOpen(true);
    setGroupDetailsRequest(value => value + 1);
  }
  const [graphRequest,setGraphRequest] = useState(0);
  const taskRequests = useRef(new Set());
  const [taskStates,setTaskStates] = useState({});
  function inspectSpendGroupVendor(vendor) {
    setSelectedVendor(vendor);
    setGraphRequest(value=>value+1);
  }
  useEffect(()=>{
    if(!graphRequest)return;
    const frame=window.requestAnimationFrame(()=>revealVendorGraph(vendorDirectoryRef.current));
    return()=>window.cancelAnimationFrame(frame);
  },[graphRequest]);


  const [directoryResult, setDirectoryResult] = useState(null);
  const [fecResult, setFecResult] = useState(null);
  const [states, setStates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [intel, setIntel] = useState(null);
  const [performance, setPerformance] = useState([]);
  const [performanceSummary, setPerformanceSummary] = useState(null);

  
  const [intelLoading, setIntelLoading] = useState(true);
  const [performanceLoading, setPerformanceLoading] = useState(true);
  const [linkedError, setError] = useState("");
  const [dispatchMessage, setDispatchMessage] = useState("");
  const [taskMessage, setTaskMessage] = useState("");
  const [resolutionMessage, setResolutionMessage] = useState("");
  const [creatingTaskId, setCreatingTaskId] = useState("");
  const [existingTaskIds, setExistingTaskIds] = useState(() => new Set());
  const [selectedVendor, setSelectedVendor] = useState(null);
  useEffect(() => {
    const params=new URLSearchParams(window.location.search);
    const payeeKey=params.get('opportunity_payee_key');
    const key=payeeKey||params.get('opportunity_vendor_id');
    const kind=payeeKey?'vendor_payee':'vendor';
    if (!key || !payeeKey&&!/^[1-9]\d*$/.test(key)) return;
    let current = true;
    api.get('/revenue-pipeline/opportunities/preview', {params:{kind,key}}).then(({data})=>{
      if(current)setSelectedVendor({...data.fields,id:kind==='vendor'?key:undefined,opportunity_record_id:kind==='vendor'?key:undefined});
    }).catch(e=>{if(current)setError(e.response?.data?.error||'Linked vendor record unavailable.');});
    return()=>{current=false;};
  }, []);

  const [sourceContext] = useState(initialUrl.source);

  const [filters, setFilters] = useState({
    q: "",
    state: initialUrl.state,
    category: "",
    status: "",
    page: 1,
    limit: 12,
    cycle: String(initialCycle("Vendors", {historical:true})),
  });

  const directoryKey = JSON.stringify(filters);
  const currentDirectory = directoryResult?.key === directoryKey ? directoryResult : null;
  const rows = useMemo(()=>currentDirectory?.rows || [],[currentDirectory]);
  const loading = !currentDirectory;
  const error = linkedError || currentDirectory?.error || "";
  const fecKey = JSON.stringify([filters.cycle,filters.q,filters.state,filters.category]);
  const currentFec = fecResult?.key === fecKey ? fecResult : null;
  const fecData = currentFec?.data ?? null;
  const fecLoading = !currentFec;
  const fecError = currentFec?.error || "";
  const fecRows = useMemo(()=> (fecData?.results || []).map(row=>({...row,opportunity_cycle:fecData.cycle})),[fecData]);
  const fecCategories = fecData?.categories || [];
  const fecStates = fecData?.states || [];
  const [selectedGroup, setSelectedGroup] = useState("All");
  const [selectedState, setSelectedState] = useState(normalizeState(initialUrl.state) || "");
  const [tooltip, setTooltip] = useState({
    visible: false,
    x: 0,
    y: 0,
    state: null,
  });

  const isFromExecutionBoard = sourceContext === "execution-board";
  const highlightedState = isFromExecutionBoard ? filters.state : "";

  useEffect(() => {
    updateUrlState(filters.state);
  }, [filters.state]);

  useEffect(() => {
    let active = true;

    async function loadFilters() {
      try {
        const [stateData, categoryData] = await Promise.all([
          api.vendorStates?.(),
          api.vendorCategories?.(),
        ]);

        if (!active) return;

        setStates(normalizeList(stateData, ["states", "results"]));
        setCategories(normalizeList(categoryData, ["categories", "results"]));
      } catch (err) {
        if (!active) return;
        setError(err?.message || "Failed to load vendor filters");
      }
    }

    loadFilters();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => { try { localStorage.setItem("vs-cycle:Vendors", String(filters.cycle)); } catch {} }, [filters.cycle]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadVendors() {
      try {
        const response = await api.vendors(filters, { signal: controller.signal });
        const data = response?.data ?? response;
        if (!active) return;
        const list = Array.isArray(data) ? data : data?.results ?? data?.vendors ?? data?.rows;
        if (!Array.isArray(list)) throw Error("Vendor directory response is unavailable.");
        setDirectoryResult({key:directoryKey,rows:list});
      } catch (err) {
        if (!active) return;

        setDirectoryResult({key:directoryKey,error:err?.response?.data?.error || err?.message || "Failed to load vendors"});
      }
    }

    setDirectoryResult(null); setError("");
    const timer = setTimeout(loadVendors, 350);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [directoryKey]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadFec() {
      try {
        const data = await loadFecVendorSpend({
          q: filters.q || undefined, state: filters.state || undefined,
          category: filters.category || undefined, cycle: filters.cycle, limit: 250,
        }, { signal: controller.signal });
        if (active) setFecResult({key:fecKey,data:readSpendPayload(data, filters.cycle)});
      } catch (err) {
        if (active) setFecResult({key:fecKey,error:err?.response?.data?.error || err?.message || "FEC vendor spend unavailable."});
      }
    }
    // Invalidate previous results, including an earlier visit to identical filters.
    setFecResult(null);
    const timer = setTimeout(loadFec, 350);
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [fecKey]);

  async function loadIntel() {
    setIntelLoading(true);

    try {
      const data = await api.vendorScoring?.();

      setIntel(data || null);

      const resolvedCount = data?.resolved_gaps?.length || 0;

      if (resolvedCount) {
        setResolutionMessage(
          `${resolvedCount} vendor gap${
            resolvedCount === 1 ? "" : "s"
          } resolved by completed task.`
        );
      } else {
        setResolutionMessage("");
      }
    } catch {
      setIntel(null);
      setResolutionMessage("");
    } finally {
      setIntelLoading(false);
    }
  }

  useEffect(() => {
    loadIntel();
  }, []);

  useEffect(() => {
    let active = true;

    async function loadPerformance() {
      try {
        setPerformanceLoading(true);
        setPerformance([]); setPerformanceSummary(null);

        const data = await api.vendorPerformance?.({
          state: filters.state,
          limit: 25,
        });

        if (!active) return;

        const apiPerformance = data?.results || [];
        setPerformance(apiPerformance.length ? apiPerformance : []);
        setPerformanceSummary(data?.summary || null);
      } catch {
        if (!active) return;

        setPerformance([]);
        setPerformanceSummary(null);
      } finally {
        if (active) setPerformanceLoading(false);
      }
    }

    loadPerformance();

    return () => {
      active = false;
    };
  }, [filters.state]);

  const displayRows = useMemo(() => {
    return rows;
  }, [rows]);

  const stateCoverage = useMemo(() => {
    return buildStateCoverage(fecData, fecRows, selectedGroup || "All");
  }, [fecData, fecRows, selectedGroup]);

  const stateCoverageByAbbr = useMemo(() => {
    const map = {};
    stateCoverage.forEach((item) => {
      map[item.state] = item;
    });
    return map;
  }, [stateCoverage]);

  const selectedStateCoverage = useMemo(() => {
    if (!selectedState) return null;
    return stateCoverage.find((state) => state.state === selectedState) || null;
  }, [stateCoverage, selectedState]);

  const displayRowsWithBaseline = useMemo(() => {
    if (!selectedStateCoverage?.vendors?.length) return displayRows;
    return displayRows;
  }, [displayRows, selectedStateCoverage]);

  const groupedVendors = useMemo(() => {
    const grouped = {};
    MAP_GROUPS.forEach((group) => {
      grouped[group] = [];
    });

    displayRowsWithBaseline.forEach((vendor) => {
      const group = normalizeVendorGroup(vendor.category, vendor.services || vendor.description);
      grouped.All.push(vendor);
      if (!grouped[group]) grouped[group] = [];
      grouped[group].push(vendor);
    });

    stateCoverage.forEach((state) => {
      state.vendors
        .filter((vendor) => vendor.source === "modeled_baseline")
        .forEach((vendor) => {
          const group = normalizeVendorGroup(vendor.category, vendor.services || vendor.description);
          if (!grouped.All.some((row) => row.id === vendor.id)) grouped.All.push(vendor);
          if (!grouped[group]) grouped[group] = [];
          if (!grouped[group].some((row) => row.id === vendor.id)) grouped[group].push(vendor);
        });
    });

    return grouped;
  }, [displayRowsWithBaseline, stateCoverage]);

  const selectedSpendGroupDetails = useMemo(() => spendGroupDetails({
    group:selectedGroup || "All", fecRows, operationalRows:rows,
    modeledRows:groupedVendors[selectedGroup || "All"] || []
  }), [selectedGroup,fecRows,rows,groupedVendors]);
  const selectedFecGroupRows = selectedSpendGroupDetails.imported;

  const visibleRows = useMemo(() => {
    const rowsForGroup =
      !selectedGroup || selectedGroup === "All"
        ? displayRows
        : displayRows.filter(
            (vendor) =>
              normalizeVendorGroup(vendor.category, vendor.services || vendor.description) === selectedGroup
          );

    return rowsForGroup;
  }, [displayRows, selectedGroup, selectedStateCoverage]);


  const activeVendor =
    selectedVendor ||
    visibleRows?.find((vendor) => vendor.source !== "modeled_baseline") ||
    visibleRows?.[0] ||
    selectedStateCoverage?.vendors?.find((vendor) => vendor.source !== "modeled_baseline") ||
    selectedStateCoverage?.vendors?.[0] ||
    null;

  const coveredStates = useMemo(
    () => stateCoverage.filter((state) => state.status.label === "Reported evidence"),
    [stateCoverage]
  );

  const thinStates = useMemo(
    () =>
      stateCoverage
        .filter((state) => state.status.label === "Limited evidence")
        .slice(0, 8),
    [stateCoverage]
  );

  const gapStates = useMemo(
    () =>
      stateCoverage
        .filter((state) => state.status.label === "Low evidence")
        .slice(0, 8),
    [stateCoverage]
  );

  useEffect(() => {
    if (!isFromExecutionBoard || loading || !displayRows.length) return;

    const timer = setTimeout(() => {
      vendorDirectoryRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [isFromExecutionBoard, loading, displayRows.length]);

  async function dispatchVendorAlerts() {
    try {
      setDispatchMessage("Dispatching vendor alerts...");

      const result = await api.dispatchVendorAlerts?.();

      setDispatchMessage(
        `Dispatched ${result?.dispatched || 0} vendor intelligence alerts.`
      );
    } catch (err) {
      setDispatchMessage(err?.message || "Failed to dispatch vendor alerts.");
    }
  }

  async function createVendorTask(action = {}) {
    const taskKey=getActionKey(action);
    if(taskRequests.current.has(taskKey))return {ok:false,error:"A task request for this vendor is already in progress."};
    taskRequests.current.add(taskKey);
    setCreatingTaskId(taskKey);
    setTaskStates(prev=>({...prev,[taskKey]:{pending:true,error:''}}));
    setTaskMessage(`Creating task: ${action.title || 'Review vendor coverage'}`);
    try {
      if(typeof api.createTask!=='function')throw Error('Task creation is unavailable. Reload and retry.');
      const result=await api.createTask({
        title:action.title || 'Review vendor coverage',description:action.detail || 'Generated from Vendor Network intelligence.',
        source:'vendor_network',state:action.state || 'National',office:'Statewide',priority:action.priority==='High'?'high':'medium',
        status:'open',assigned_to:action.owner || 'Operations',due_label:action.priority==='High'?'Today':action.due || 'This Week',
        metadata:{vendor_action_id:taskKey,vendor_action:action}
      });
      const task=savedVendorTask(result);
      setExistingTaskIds(prev=>new Set([...prev,taskKey]));
      setTaskMessage(`${result.duplicate?'Opening existing':'Opening saved'} task: ${task.title || action.title}`);
      window.location.assign(vendorTaskHref(task));
      return {ok:true,task};
    } catch(err) {
      const error=err?.response?.data?.error || err?.message || 'Failed to create vendor task.';
      setTaskMessage(error);setTaskStates(prev=>({...prev,[taskKey]:{pending:false,error}}));
      return {ok:false,error};
    } finally {
      taskRequests.current.delete(taskKey);setCreatingTaskId('');
      setTaskStates(prev=>({...prev,[taskKey]:{...prev[taskKey],pending:false}}));
    }
  }

  async function createCoverageTask(state = selectedStateCoverage) {
    if (!state) return;

    await createVendorTask({
      title: `${state.state} ${selectedGroup} vendor coverage review`,
      detail: `Review ${state.state_name}: ${state.status.label}. Imported payee groups: ${state.live_vendor_count ?? "not observed"}; geographic totals span all service groups in the current filters. Verify source coverage and supplier availability separately.`,
      state: state.state,
      owner: "Operations",
      priority: state.status.label === "Low evidence" ? "High" : "Medium",
      due: state.status.label === "Low evidence" ? "Today" : "This Week",
      vendor_group: selectedGroup,
    });
  }

  const effectiveIntel = intel;

  const summary = useMemo(() => {
    return (
      effectiveIntel?.summary || {
        total_vendors: displayRows.length,
        active_vendors: displayRows.filter(
          (row) => String(row.status || "").toLowerCase() === "active"
        ).length,
        states_covered: coveredStates.length,
        categories_covered: new Set(
          displayRows.map((row) => row.category).filter(Boolean)
        ).size,
        high_gap_states: 0,
        medium_gap_states: 0,
        resolved_gap_states: 0,
      }
    );
  }, [effectiveIntel, displayRows, coveredStates.length]);

  const gapCount = intel?.summary
    ? Number(intel.summary.high_gap_states ?? 0) + Number(intel.summary.medium_gap_states ?? 0)
    : null;

  const resolvedGapCount = intel ? Number(summary.resolved_gap_states ?? effectiveIntel?.resolved_gaps?.length ?? 0) : null;

  const effectivePerformance = performance;
  const strongPerformanceCount = performanceLoading || (!performanceSummary && !performance.length) ? null : Number(
    performanceSummary?.strong_vendors ??
      effectivePerformance.filter((row) => Number(row.overall_score || 0) >= 85).length
  );
  const riskPerformanceCount = performanceLoading || (!performanceSummary && !performance.length) ? null : Number(
    performanceSummary?.risk_vendors ??
      effectivePerformance.filter((row) => row.overall_score != null && Number.isFinite(Number(row.overall_score)) && Number(row.overall_score) < 70).length
  );

  const highlightedRowsCount = useMemo(() => {
    if (!highlightedState) return 0;

    return displayRows.filter((row) =>
      statesMatch(row.state || row.primary_state, highlightedState)
    ).length;
  }, [displayRows, highlightedState]);

  const mergedStates = useMemo(() => {
    const values = new Set(Object.keys(STATE_ABBR_TO_NAME));

    function addState(item) {
      if (!item) return;

      if (typeof item === "string") {
        const state = normalizeState(item);
        if (state) values.add(state);
        return;
      }

      const value =
        item.state ||
        item.name ||
        item.primary_state ||
        item.payee_state ||
        item.abbr ||
        "";

      const state = normalizeState(value);
      if (state) values.add(state);
    }

    states.forEach(addState);
    fecStates.forEach(addState);

    return [...values].filter(Boolean).sort();
  }, [states, fecStates]);

  const totalFecSpend = fecData?.summary.total_spend;
  const directoryCount = loading || currentDirectory?.error ? null : rows.length;
  const fecTotal = fecData?.summary.total_vendors;
  const geographicGroups = fecData?.summary.states_covered;

  function showTooltip(event, state) {
    setTooltip({
      visible: true,
      x: event.clientX,
      y: event.clientY,
      state,
    });
  }

  function hideTooltip() {
    setTooltip((prev) => ({ ...prev, visible: false }));
  }

  const navSections = [
    { id: "vendors-overview", label: "Overview" },
    { id: "vendors-metrics", label: "Metrics" },
    { id: "vendors-controls", label: "Controls" },
    { id: "vendors-map", label: "Coverage Map" },
    { id: "vendors-groups", label: "Groups", badge: VENDOR_GROUPS.length },
    { id: "vendors-fec", label: "FEC Spend", badge: fecTotal ?? "—" },
    { id: "vendors-coverage", label: "Coverage" },
    { id: "vendors-performance", label: "Performance", badge: effectivePerformance.length },
    { id: "vendors-directory", label: "Directory", badge: visibleRows.length },
    { id: "vendors-gaps", label: "Gaps", badge: gapCount },
    { id: "vendors-actions", label: "Actions", badge: effectiveIntel?.recommended_actions?.length || 0 },
  ];

  return (
    <PageShell
      eyebrow="Vendor Intelligence"
      title="Vendor Network"
      description="Live campaign vendor coverage, FEC spending intelligence, U.S. coverage mapping, performance scoring, operational readiness, and execution tasking."
      tickerItems={[
        {
          label: "Directory rows loaded",
          value: directoryCount ?? "—",
          dotClass: directoryCount == null ? "vs-live-dot-warning" : "vs-live-dot-success",
        },
        {
          label: "Reported geographic groups",
          value: geographicGroups ?? "—",
          dotClass: fecData ? "vs-live-dot-success" : "vs-live-dot-warning",
        },
        {
          label: "FEC Spend",
          value: fmtMoney(totalFecSpend),
          dotClass: fecRows.length ? "vs-live-dot-success" : "vs-live-dot-warning",
        },
        {
          label: "Performance",
          value: strongPerformanceCount == null ? "Unavailable" : `${strongPerformanceCount} strong / ${riskPerformanceCount} risk`,
          dotClass: riskPerformanceCount == null ? "vs-live-dot-warning" : riskPerformanceCount ? "vs-live-dot" : "vs-live-dot-success",
        },
      ]}
    >
      <style>{`
        .vendors-exec-ribbon {
          display: grid;
          grid-template-columns: minmax(300px, 0.95fr) minmax(0, 1.15fr);
          gap: 18px;
          align-items: stretch;
          border: 1px solid rgba(148, 163, 184, 0.16);
          border-radius: 28px;
          background:
            radial-gradient(circle at top right, rgba(59, 130, 246, 0.18), transparent 34%),
            radial-gradient(circle at bottom left, rgba(251, 146, 60, 0.12), transparent 30%),
            linear-gradient(135deg, rgba(15, 23, 42, 0.94), rgba(2, 6, 23, 0.86));
          box-shadow: 0 28px 80px rgba(2, 6, 23, 0.32);
          padding: 20px;
          min-width: 0;
          overflow: hidden;
        }

        .vendors-exec-copy {
          min-width: 0;
        }

        .vendors-exec-copy span,
        .vendors-exec-grid span {
          display: block;
          color: rgba(147, 197, 253, 0.86);
          font-size: 11px;
          font-weight: 950;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        .vendors-exec-copy strong {
          display: block;
          margin-top: 8px;
          color: white;
          font-size: clamp(30px, 4vw, 50px);
          line-height: 1;
          font-weight: 950;
          letter-spacing: -0.07em;
        }

        .vendors-exec-copy p {
          margin: 12px 0 0;
          color: rgba(226, 232, 240, 0.78);
          line-height: 1.6;
          max-width: 820px;
        }

        .vendors-exec-badges,
        .vendors-exec-actions,
        .vendors-action-center {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          align-items: center;
        }

        .vendors-exec-badges {
          margin-top: 14px;
        }

        .vendors-exec-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          min-width: 0;
        }

        .vendors-exec-grid div {
          border: 1px solid rgba(148, 163, 184, 0.14);
          border-radius: 18px;
          background: rgba(2, 6, 23, 0.34);
          padding: 14px;
          min-width: 0;
        }

        .vendors-exec-grid strong {
          display: block;
          margin-top: 7px;
          color: white;
          font-size: 20px;
          font-weight: 950;
          overflow-wrap: anywhere;
        }

        .vendors-exec-actions {
          grid-column: 1 / -1;
          border-top: 1px solid rgba(148, 163, 184, 0.12);
          padding-top: 14px;
        }

        .vendors-exec-actions button,
        .vendors-action-center button {
          border: 1px solid rgba(148, 163, 184, 0.18);
          background: rgba(15, 23, 42, 0.74);
          color: rgba(226, 232, 240, 0.92);
          border-radius: 15px;
          padding: 11px 12px;
          font-size: 12px;
          font-weight: 850;
          cursor: pointer;
          text-decoration: none;
        }

        .vendors-exec-actions button:hover,
        .vendors-action-center button:hover {
          border-color: rgba(96, 165, 250, 0.48);
          background: rgba(37, 99, 235, 0.24);
          color: white;
        }

        .vendors-action-center button:disabled {
          opacity: 0.62;
          cursor: not-allowed;
        }

        .vendors-exec-stack {
          display: grid;
          gap: 18px;
          min-width: 0;
        }


        .vs-premium-row-card {
          border: 1px solid rgba(148, 163, 184, 0.16);
          border-radius: 18px;
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.78), rgba(15, 23, 42, 0.48));
          box-shadow: 0 14px 34px rgba(2, 6, 23, 0.18);
          overflow: hidden;
          transition: transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease, opacity 220ms ease;
          animation: vsGapIn 260ms ease both;
        }

        .vs-premium-row-card:hover {
          transform: translateY(-1px);
          border-color: rgba(96, 165, 250, 0.32);
          box-shadow: 0 18px 42px rgba(2, 6, 23, 0.24);
        }

        .vs-premium-row-card.is-elevated {
          border-color: rgba(248, 113, 113, 0.32);
          background: linear-gradient(135deg, rgba(127, 29, 29, 0.22), rgba(15, 23, 42, 0.68));
        }

        .vs-premium-row-card.is-action {
          border-color: rgba(34, 197, 94, 0.18);
        }

        .vs-premium-row-card.is-highlighted-vendor {
          border-color: rgba(34, 197, 94, 0.55);
          background: linear-gradient(135deg, rgba(22, 101, 52, 0.26), rgba(15, 23, 42, 0.72));
          box-shadow: 0 0 0 1px rgba(34, 197, 94, 0.28), 0 18px 46px rgba(22, 163, 74, 0.14);
        }

        .vs-premium-row-card.is-resolved-gap {
          border-color: rgba(34, 197, 94, 0.42);
          background: linear-gradient(135deg, rgba(20, 83, 45, 0.28), rgba(15, 23, 42, 0.62));
          animation: vsResolvedPulse 680ms ease both;
        }

        .vs-premium-row-card .vs-responsive-row {
          border: 0;
          background: transparent;
        }

        .vs-vendor-source-strip {
          padding: 0 16px 14px;
          color: rgba(203, 213, 225, 0.72);
          font-size: 12px;
          line-height: 1.45;
        }

        .vs-vendor-row-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 12px;
        }

        .vs-vendor-group-card {
          border: 1px solid rgba(148, 163, 184, 0.16);
          border-radius: 18px;
          background:
            radial-gradient(circle at top right, rgba(59, 130, 246, 0.14), transparent 32%),
            linear-gradient(135deg, rgba(15, 23, 42, 0.82), rgba(15, 23, 42, 0.48));
          box-shadow: 0 14px 34px rgba(2, 6, 23, 0.18);
          color: var(--vs-text);
          cursor: pointer;
          display: grid;
          gap: 14px;
          min-height: 154px;
          padding: 16px;
          text-align: left;
          transition: transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
        }

        .vs-vendor-group-card:hover {
          transform: translateY(-2px);
          border-color: rgba(96, 165, 250, 0.42);
          box-shadow: 0 18px 42px rgba(2, 6, 23, 0.28);
        }

        .vs-vendor-group-card.is-active {
          border-color: rgba(96, 165, 250, 0.58);
          box-shadow: 0 0 0 1px rgba(96, 165, 250, 0.18), 0 18px 42px rgba(2, 6, 23, 0.28);
        }

        .vs-vendor-group-title {
          color: var(--vs-text);
          font-size: 17px;
          font-weight: 900;
          letter-spacing: -0.02em;
        }

        .vs-vendor-group-subtitle {
          color: rgba(203, 213, 225, 0.72);
          font-size: 12px;
          margin-top: 5px;
        }

        .vs-vendor-group-money {
          color: var(--vs-text);
          font-size: 24px;
          font-weight: 950;
          letter-spacing: -0.04em;
        }

        .vs-vendor-group-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .vs-execution-filter-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          flex-wrap: wrap;
        }

        .vs-execution-filter-banner-copy {
          min-width: 220px;
          flex: 1;
        }

        .vs-vendor-map-shell {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 16px;
          align-items: stretch;
        }

        .vs-vendor-map-side {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 18px;
          align-items: stretch;
          min-width: 0;
        }

        .vs-vendor-map-side .vs-section-card,
        .vs-vendor-map-side .vs-card {
          width: 100%;
          min-width: 0;
        }

        .vs-vendor-map-side .vs-row-title,
        .vs-vendor-map-side .vs-row-subtitle,
        .vs-vendor-map-side .vs-meta-label,
        .vs-vendor-map-side .vs-meta-value {
          white-space: normal !important;
          overflow: visible !important;
          text-overflow: clip !important;
          overflow-wrap: anywhere;
        }

        .vs-vendor-map-side .vs-responsive-meta {
          grid-template-columns: repeat(4, minmax(150px, 1fr)) !important;
          overflow-x: auto !important;
          padding-bottom: 4px;
        }

        .vs-vendor-map-side .vs-button {
          min-height: 44px;
          white-space: normal;
          line-height: 1.35;
        }

        .vs-vendor-map-frame {
          height: 540px;
          min-height: 540px;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          border-radius: 22px;
          background:
            radial-gradient(circle at 20% 0%, rgba(59, 130, 246, 0.14), transparent 34%),
            linear-gradient(135deg, rgba(15, 23, 42, 0.88), rgba(2, 6, 23, 0.72));
          border: 1px solid rgba(148, 163, 184, 0.14);
        }

        .vs-vendor-map-tooltip {
          position: fixed;
          z-index: 90;
          width: 260px;
          pointer-events: none;
          padding: 12px 14px;
          border-radius: 16px;
          background: rgba(2, 6, 23, 0.96);
          border: 1px solid rgba(148, 163, 184, 0.2);
          box-shadow: 0 18px 42px rgba(0, 0, 0, 0.38);
          color: var(--vs-text);
        }

        .vs-tooltip-title {
          font-weight: 900;
          font-size: 14px;
        }

        .vs-tooltip-copy {
          margin-top: 5px;
          font-size: 12px;
          color: var(--vs-text-muted);
        }

        .vs-tooltip-grid {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 5px 10px;
          margin-top: 10px;
          font-size: 12px;
        }

        .vs-tooltip-grid span {
          color: var(--vs-text-muted);
        }

        .vs-map-legend {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          align-items: center;
        }

        .vs-legend-item {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: var(--vs-text-muted);
          font-size: 12px;
          font-weight: 800;
        }

        .vs-legend-swatch {
          width: 12px;
          height: 12px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,0.18);
        }

        .vs-vendor-coverage-row {
          border: 1px solid rgba(148, 163, 184, 0.16);
          border-radius: 18px;
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.78), rgba(15, 23, 42, 0.48));
          overflow: hidden;
        }

        .vs-vendor-coverage-row .vs-responsive-row {
          border: 0;
          background: transparent;
        }

        .vs-coverage-actions {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          padding: 0 16px 16px;
        }

        .vs-vendor-map-side .vs-card,
        .vs-vendor-map-side section {
          height: auto;
        }

        .vs-vendor-map-side .vs-responsive-row {
          min-height: auto;
        }

        .vs-vendor-map-side > section,
        .vs-vendor-map-side > .vs-card {
          min-height: 100%;
        }

        .vs-vendor-balanced-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
          align-items: start;
        }

        .vs-vendor-balanced-grid > * {
          min-width: 0;
        }

        .vs-vendor-compact-list .vs-stack {
          gap: 10px;
        }

        @media (max-width: 1100px) {
          .vs-vendor-balanced-grid,
          .vendors-exec-ribbon {
            grid-template-columns: 1fr;
          }
        }

        @keyframes vsGapIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes vsResolvedPulse {
          0% {
            opacity: 0;
            transform: translateY(8px) scale(0.985);
            box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.0);
          }
          45% {
            opacity: 1;
            transform: translateY(0) scale(1);
            box-shadow: 0 0 0 4px rgba(34, 197, 94, 0.18);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
            box-shadow: 0 0 0 1px rgba(34, 197, 94, 0.22), 0 18px 46px rgba(22, 163, 74, 0.10);
          }
        }

        @media (max-width: 1280px) {
          .vs-vendor-map-side {
            grid-template-columns: 1fr;
          }

          .vs-vendor-map-frame {
            height: 500px;
            min-height: 500px;
          }
        }

        @media (max-width: 760px) {
          .vs-vendor-map-side .vs-responsive-meta {
            grid-template-columns: 1fr 1fr !important;
          }

          .vs-vendor-map-side .vs-grid-2,
          .vs-vendor-map-side .vs-grid-3 {
            grid-template-columns: 1fr !important;
          }

          .vs-vendor-map-frame {
            height: 390px;
            min-height: 390px;
          }
        }
      `}</style>

      <SourcedVendorProfiles />

      <div className="vendors-exec-stack">
        <VendorExecutiveHeader
          directoryCount={directoryCount} fecData={fecData} fecLoading={fecLoading} fecError={fecError}
          gapCount={intel ? gapCount : null} strongPerformanceCount={strongPerformanceCount}
          riskPerformanceCount={riskPerformanceCount} selectedGroup={selectedGroup}
          dispatchVendorAlerts={dispatchVendorAlerts}
        />

        <ExecutivePageNav sections={navSections} />
      </div>

      {isFromExecutionBoard ? (
        <div className="vs-banner vs-live-banner-pulse vs-execution-filter-banner">
          <div className="vs-execution-filter-banner-copy">
            Filtered from Execution Board — highlighting vendor coverage connected
            to this task{filters.state ? ` in ${filters.state}` : ""}.
            {highlightedRowsCount
              ? ` ${highlightedRowsCount} matching vendor${
                  highlightedRowsCount === 1 ? "" : "s"
                } highlighted.`
              : ""}
          </div>

          <button
            type="button"
            className="vs-button vs-button-secondary"
            onClick={goToCommandCenter}
          >
            Back to Command Center
          </button>
        </div>
      ) : null}

      {resolutionMessage ? (
        <div className="vs-banner vs-live-banner-pulse">
          {resolutionMessage}
        </div>
      ) : null}

      {error ? <div className="vs-banner vs-banner-danger">{error}</div> : null}
      {fecError ? <div className="vs-banner vs-banner-danger">{fecError}</div> : null}
      {dispatchMessage ? <div className="vs-banner">{dispatchMessage}</div> : null}

      {taskMessage ? (
        <div className="vs-banner vs-live-banner-pulse">{taskMessage}</div>
      ) : null}

      <MapTooltip tooltip={{...tooltip,state:stateCoverageByAbbr[tooltip.state?.state]}} />

      <CollapsibleSection
        id="vendors-metrics"
        title="Vendor Network Metrics"
        subtitle="Directory page and full matching imported FEC summary. Service-group selection filters detail rows only."
        defaultOpen
        right={<Badge tone={gapCount ? "danger" : "active"}>{gapCount ?? "—"} reported gaps</Badge>}
      >
        <div className="vs-grid-4">
          <StatCard
            label="Directory Rows Loaded"
            value={directoryCount ?? "—"}
            delta="Current page · not directory total"
            tone="up"
          />
          <StatCard
            label="Reported Geographic Groups"
            value={geographicGroups ?? "—"}
            delta="FEC geography groups · not readiness"
            tone="up"
          />
          <StatCard
            label="Imported FEC Payee Groups"
            value={fecTotal ?? "—"}
            delta={fecData ? `${fecRows.length} detail rows loaded · full matching count` : spendStatus(fecData, fecLoading, fecError)}
            tone="up"
          />
          <StatCard
            label="FEC Spend"
            value={fmtMoney(totalFecSpend)}
            delta="All matching imported records · not national total"
            tone="up"
          />
        </div>
      </CollapsibleSection>

      <div id="vendors-controls">
      <SectionCard
        title="Vendor Controls"
        subtitle="Filter the live vendor network and modeled national coverage baseline."
        right={
          <button
            type="button"
            className="vs-decision-btn deploy"
            onClick={dispatchVendorAlerts}
          >
            Dispatch Vendor Alerts
          </button>
        }
      >
        <div className="vs-grid-4">
          <input
            className="vs-input"
            placeholder="Search vendors"
            value={filters.q}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                q: e.target.value,
                page: 1,
              }))
            }
          />

          <select
            className="vs-input"
            value={filters.state}
            onChange={(e) =>
              setFilters((prev) => {
                const state = e.target.value;
                setSelectedState(normalizeState(state) || "");
                return {
                  ...prev,
                  state,
                  page: 1,
                };
              })
            }
          >
            <option value="">All states</option>
            {mergedStates.map((value) => (
              <option key={value} value={value}>
                {value} - {STATE_ABBR_TO_NAME[value] || value}
              </option>
            ))}
          </select>

          <select
            className="vs-input"
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
          >
            {MAP_GROUPS.map((value) => (
              <option key={value} value={value}>
                {value === "All" ? "All service groups" : value}
              </option>
            ))}
          </select>

          <select
            className="vs-input"
            value={filters.cycle}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                cycle: e.target.value,
                page: 1,
              }))
            }
          >
            {cycleOptions({historical:true, selected:filters.cycle}).map(year => <option key={year} value={year}>{year} Cycle</option>)}
          </select>
        </div>
      </SectionCard>
      </div>

      <CollapsibleSection
        id="vendors-map"
        title="U.S. Vendor Coverage Map"
        subtitle="Geography totals reflect all matching imported records (not the service-group selector). Color indicates evidence depth, not operational readiness. Modeled references and loaded payee display-state rows are separate."
        right={
          <div className="vs-map-legend">
            <span className="vs-legend-item"><span className="vs-legend-swatch" style={{ background: "#166534" }} /> Reported evidence</span>
            <span className="vs-legend-item"><span className="vs-legend-swatch" style={{ background: "#92400e" }} /> Limited evidence</span>
            <span className="vs-legend-item"><span className="vs-legend-swatch" style={{ background: "#7f1d1d" }} /> Low evidence</span>
          </div>
        }
      >
        <div className="vs-vendor-map-shell">
          <div className="vs-vendor-map-frame">
            {fecLoading ? (
              <EmptyState text="Loading vendor coverage map..." />
            ) : (
              <ComposableMap
                projection="geoAlbersUsa"
                projectionConfig={{ scale: 1040 }}
                style={{
                  width: "100%",
                  maxWidth: "980px",
                  height: "515px",
                }}
              >
                <Geographies geography={US_TOPO_JSON}>
                  {({ geographies }) =>
                    geographies.map((geo) => {
                      const stateName = geo.properties?.name;
                      const abbr = STATE_NAME_TO_ABBR[stateName];
                      const state = abbr ? stateCoverageByAbbr[abbr] : null;
                      const status = state?.status || coverageStatus(1, true);
                      const isActive = selectedState === abbr;

                      return (
                        <Geography
                          key={geo.rsmKey}
                          geography={geo}
                          onMouseEnter={(event) => {
                            if (state) showTooltip(event, state);
                          }}
                          onMouseMove={(event) => {
                            if (state) showTooltip(event, state);
                          }}
                          onMouseLeave={hideTooltip}
                          onClick={() => {
                            if (abbr) setSelectedState(abbr);
                          }}
                          style={{
                            default: {
                              fill: status.fill,
                              stroke: isActive ? "#f8fafc" : status.stroke,
                              strokeWidth: isActive ? 1.8 : 0.85,
                              outline: "none",
                              cursor: "pointer",
                            },
                            hover: {
                              fill: status.fill,
                              stroke: "#f8fafc",
                              strokeWidth: 1.6,
                              outline: "none",
                              cursor: "pointer",
                            },
                            pressed: {
                              fill: status.fill,
                              stroke: "#f8fafc",
                              strokeWidth: 1.4,
                              outline: "none",
                            },
                          }}
                        />
                      );
                    })
                  }
                </Geographies>

                {stateCoverage
                  .filter((state) => STATE_CENTROIDS[state.state])
                  .map((state) => {
                    const isActive = selectedState === state.state;
                    const coords = STATE_CENTROIDS[state.state];

                    return (
                      <Marker key={state.state} coordinates={coords}>
                        <circle
                          r={isActive ? 8 : 4.8}
                          fill={state.modeled ? "#cbd5e1" : "#f8fafc"}
                          stroke="#020617"
                          strokeWidth={2}
                          onMouseEnter={(event) => showTooltip(event, state)}
                          onMouseMove={(event) => showTooltip(event, state)}
                          onMouseLeave={hideTooltip}
                          onClick={() => setSelectedState(state.state)}
                          style={{ cursor: "pointer" }}
                        />
                        <text
                          textAnchor="middle"
                          y={-10}
                          style={{
                            fontFamily: "inherit",
                            fill: "#e5e7eb",
                            fontSize: 9,
                            fontWeight: 800,
                            pointerEvents: "none",
                          }}
                        >
                          {state.state}
                        </text>
                      </Marker>
                    );
                  })}
              </ComposableMap>
            )}
          </div>

          <div className="vs-vendor-map-side">
            <SectionCard
              title={
                selectedStateCoverage
                  ? `${selectedStateCoverage.state_name} Vendor Coverage`
                  : "State Coverage Detail"
              }
              subtitle={
                selectedStateCoverage
                  ? `${selectedStateCoverage.state} | all-group geographic aggregate | ${selectedStateCoverage.status.label}`
                  : "Select a state on the map."
              }
              right={
                selectedStateCoverage ? (
                  <Badge tone={selectedStateCoverage.status.tone}>
                    {selectedStateCoverage.coverage_score == null ? "—" : `${selectedStateCoverage.coverage_score}/100`}
                  </Badge>
                ) : null
              }
            >
              {!selectedStateCoverage ? (
                <EmptyState text="Select a state to inspect vendor coverage." />
              ) : (
                <div className="vs-stack">
                  <div className="vs-grid-3">
                    <StatCard
                      label="FEC Payee Groups"
                      value={selectedStateCoverage.live_vendor_count ?? "—"}
                      delta="Geographic aggregate · all groups"
                      tone="up"
                    />
                    <StatCard
                      label="Loaded Detail Rows"
                      value={selectedStateCoverage.vendor_count}
                      delta="Selected group · assigned display state"
                      tone="up"
                    />
                    <StatCard
                      label="Imported Spend"
                      value={fmtMoney(selectedStateCoverage.total_spend)}
                      delta="Geographic aggregate · all groups"
                      tone="up"
                    />
                  </div>

                  <div className="vs-grid-2">
                    <button
                      type="button"
                      className="vs-button vs-button-secondary"
                      onClick={() => goToStateOperations(selectedStateCoverage.state, selectedGroup)}
                    >
                      State Operations
                    </button>
                    <button
                      type="button"
                      className="vs-button vs-button-secondary"
                      onClick={() => goToExecutiveMap(selectedStateCoverage.state, selectedGroup)}
                    >
                      Executive Map
                    </button>
                  </div>

                  <button
                    type="button"
                    className="vs-button"
                    onClick={() =>
                      goToCommandCenter({
                        state: selectedStateCoverage.state,
                        coverage: selectedStateCoverage.status.label,
                        score: selectedStateCoverage.coverage_score == null ? "" : String(selectedStateCoverage.coverage_score),
                        group: selectedGroup,
                        source: "vendor-network",
                      })
                    }
                  >
                    Send State to Command Center
                  </button>

                  <button
                    type="button"
                    className="vs-button vs-button-secondary"
                    onClick={() => createCoverageTask(selectedStateCoverage)}
                  >
                    Create Coverage Task
                  </button>
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Loaded Payee Details & Planning References"
              subtitle="Loaded payee groups assigned this display state, followed by planning-only modeled references. Payee spend may span states."
              right={<Badge tone="accent">{selectedStateCoverage?.vendors?.length || 0} records</Badge>}
            >
              <div className="vs-stack">
                {!selectedStateCoverage?.vendors?.length ? (
                  <EmptyState text="No vendor records available for this state/group." />
                ) : (
                  selectedStateCoverage.vendors
                    .slice()
                    .sort((a, b) => {
                      if (a.source === "modeled_baseline" && b.source !== "modeled_baseline") return 1;
                      if (a.source !== "modeled_baseline" && b.source === "modeled_baseline") return -1;
                      return Number(b.contract_value || b.fec_contract_value || 0) - Number(a.contract_value || a.fec_contract_value || 0);
                    })
                    .slice(0, 6)
                    .map((vendor, index) => (
                      <VendorMiniRow
                        key={vendor.id || vendor.vendor_id || `${vendor.vendor_name}-${index}`}
                        vendor={vendor}
                        cycle={vendor.opportunity_cycle || filters.cycle}
                        taskState={taskStates[getActionKey({title:`Review ${vendor.name || vendor.vendor_name || "Unnamed Vendor"}`,state:vendor.state || vendor.primary_state || "Unknown",cycle:vendor.opportunity_cycle || filters.cycle})]}
                      />
                    ))
                )}
              </div>
            </SectionCard>

            <SectionCard
              title="Coverage Workflow"
              subtitle="Review imported evidence and planning references; no operational coverage is inferred."
              right={<Badge tone={selectedStateCoverage?.modeled ? "demo" : "active"}>{selectedStateCoverage?.modeled ? "Not observed" : "Reported evidence"}</Badge>}
            >
              {!selectedStateCoverage ? (
                <EmptyState text="Select a state to see workflow actions." />
              ) : (
                <div className="vs-stack">
                  <ResponsiveRow
                    title={`${selectedStateCoverage.state_name} evidence review`}
                    subtitle={`${selectedStateCoverage.status.label} in imported geography aggregates`}
                    meta={[
                      { label: "Evidence index", value: selectedStateCoverage.coverage_score == null ? "—" : `${selectedStateCoverage.coverage_score}/100` },
                      { label: "FEC payee groups", value: selectedStateCoverage.live_vendor_count ?? "—" },
                      { label: "Loaded detail rows", value: selectedStateCoverage.vendor_count },
                      { label: "Groups", value: selectedStateCoverage.categories.join(", ") || "None" },
                    ]}
                    right={<Badge tone={selectedStateCoverage.status.tone}>{selectedStateCoverage.status.label}</Badge>}
                  />

                  <div className="vs-grid-2">
                    <button
                      type="button"
                      className="vs-button vs-button-secondary"
                      onClick={() =>
                        setFilters((prev) => ({
                          ...prev,
                          state: selectedStateCoverage.state,
                          page: 1,
                        }))
                      }
                    >
                      Filter Directory
                    </button>
                    <button
                      type="button"
                      className="vs-button"
                      onClick={() => createCoverageTask(selectedStateCoverage)}
                    >
                      Create Task
                    </button>
                  </div>
                </div>
              )}
            </SectionCard>
          </div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        id="vendors-groups"
        title="Vendor Spend Groups"
        subtitle="Keyword classification of loaded FEC payee groups; subtotals are not full group totals. Open details for separate directory and modeled references."
        right={<Badge tone="info">6 groups</Badge>}
      >
        <div className="vs-grid-3">
          {VENDOR_GROUPS.map((group) => (
            <VendorGroupCard
              key={group}
              group={group}
              vendors={spendGroupDetails({group,fecRows}).imported} ready={Boolean(fecData)}
              selected={selectedGroup === group}
              expanded={groupDetailsOpen && selectedGroup === group}
              onOpenGroup={openSpendGroup}
            />
          ))}
        </div>
      </CollapsibleSection>

      <section id="vendors-spend-group-details" ref={groupDetailsRef} tabIndex={-1} hidden={!groupDetailsOpen}
        className="vs-card-muted" aria-label="Selected spend group details"
        style={{padding:16,margin:"16px 0",minWidth:0,scrollMarginTop:132}}>
        {groupDetailsOpen && <VendorSpendGroupDetails
          details={selectedSpendGroupDetails} cycle={filters.cycle} state={filters.state} query={filters.q}
          fecLoading={fecLoading} fecError={fecError} operationalLoading={loading} operationalError={error}
          onClose={() => setGroupDetailsOpen(false)} onInspectVendor={inspectSpendGroupVendor} onCreateCommandTask={createVendorTask}
        />}
      </section>

      <CollapsibleSection
        id="vendors-fec"
        title="FEC Vendor Spend Intelligence"
        subtitle={`${selectedGroup || "All"} group: ${fecRows.length} of ${fecTotal ?? "—"} matching payee groups loaded before the group filter. Imported records only.`}
        right={<Badge tone={fecRows.length ? "active" : "demo"}>{fecLoading ? "Loading" : fecError ? "Unavailable" : `${selectedFecGroupRows.length} loaded rows`}</Badge>}
      >
        <div className="vs-stack">
          {fecLoading ? (
            <EmptyState text="Loading FEC vendor spend intelligence..." />
          ) : fecError ? (
            <EmptyState text="Imported FEC spending unavailable." />
          ) : !selectedFecGroupRows.length ? (
            <EmptyState text="No loaded FEC vendor rows match this spend group and the current filters. This does not establish zero spending." />
          ) : (
            <ShowMoreList
              items={selectedFecGroupRows}
              initialCount={8}
              showAllLabel={(count) => `Show All ${count} FEC Vendors`}
              className="vs-stack"
              renderItem={(vendor) => (
                <VendorRow
                  vendor={vendor}
                  cycle={vendor.opportunity_cycle || filters.cycle}
                  taskState={taskStates[getActionKey({title:`Review ${vendor.name || vendor.vendor_name || "Unnamed Vendor"}`,state:vendor.state || vendor.primary_state || "Unknown",cycle:vendor.opportunity_cycle || filters.cycle})]}
                  highlighted={false}
                  onCreateCommandTask={createVendorTask}
                  onInspectVendor={inspectSpendGroupVendor}
                />
              )}
            />
          )}
        </div>
      </CollapsibleSection>

      <div id="vendors-coverage" className="vs-vendor-balanced-grid">
        <SectionCard
          title="Low Reported Evidence"
          subtitle="Returned geographic groups with few reported payee names; not confirmed operational gaps."
          right={<Badge tone={gapStates.length ? "danger" : "active"}>{fecData ? gapStates.length : "—"} shown</Badge>}
        >
          <div className="vs-stack">
            {!gapStates.length ? (
              <EmptyState text="No low-evidence geographic groups shown. Missing imports do not establish coverage." />
            ) : (
              <ShowMoreList
                items={gapStates}
                initialCount={8}
                showAllLabel={(count) => `Show All ${count} Coverage Gaps`}
                className="vs-stack"
                renderItem={(state) => (
                  <StateCoverageRow
                    item={state}
                    selectedGroup={selectedGroup}
                    onCreateTask={createCoverageTask}
                  />
                )}
              />
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Limited Reported Evidence"
          subtitle="Intermediate evidence depth in returned geographic groups; not supplier availability."
          right={<Badge tone={thinStates.length ? "demo" : "active"}>{fecData ? thinStates.length : "—"} shown</Badge>}
        >
          <div className="vs-stack">
            {!thinStates.length ? (
              <EmptyState text="No intermediate-evidence geographic groups shown." />
            ) : (
              <ShowMoreList
                items={thinStates}
                initialCount={8}
                showAllLabel={(count) => `Show All ${count} Thin Coverage States`}
                className="vs-stack"
                renderItem={(state) => (
                  <StateCoverageRow
                    item={state}
                    selectedGroup={selectedGroup}
                    onCreateTask={createCoverageTask}
                  />
                )}
              />
            )}
          </div>
        </SectionCard>
      </div>

      <div id="vendors-performance" className="vs-vendor-balanced-grid">
        <SectionCard
          title="FEC Spend Categories"
          subtitle="Server category aggregates across matching imported records, independent of the detail group selector."
          right={<Badge tone="info">{fecCategories.length} categories</Badge>}
        >
          <div className="vs-stack">
            {fecLoading || fecError ? (
              <EmptyState text={fecLoading ? "Loading imported categories..." : "Imported categories unavailable."} />
            ) : !fecCategories.length ? (
              <EmptyState text="No imported categories visible for these filters." />
            ) : (
              <ShowMoreList
                items={fecCategories}
                initialCount={8}
                showAllLabel={(count) => `Show All ${count} Spend Categories`}
                className="vs-stack"
                renderItem={(item) => <SpendCategoryRow item={item} />}
              />
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Top Vendor Performance"
          subtitle="Ratings from the separate operational performance endpoint; not measured FEC spending performance."
          right={<Badge tone="accent">{effectivePerformance.length} scored</Badge>}
        >
          <div className="vs-stack">
            {performanceLoading ? (
              <EmptyState text="Loading vendor performance..." />
            ) : !effectivePerformance.length ? (
              <EmptyState text="No operational performance ratings available in this response." />
            ) : (
              <ShowMoreList
                items={effectivePerformance}
                initialCount={8}
                showAllLabel={(count) => `Show All ${count} Performance Rows`}
                className="vs-stack"
                renderItem={(item) => <PerformanceRow item={item} />}
              />
            )}
          </div>
        </SectionCard>
      </div>

      <div className="vs-vendor-balanced-grid">
        <div id="vendors-directory" ref={vendorDirectoryRef} tabIndex={-1} style={{scrollMarginTop:132}}>
          {activeVendor ? (
            <PoliticalGraphContextPanel
              key={JSON.stringify([activeVendor.opportunity_record_id || "",activeVendor.vendor_name || activeVendor.name,activeVendor.state || activeVendor.primary_state || ""])}
              entityType="vendor"
              entityId={activeVendor.opportunity_record_id || ""}
              entityName={activeVendor.vendor_name || activeVendor.name}
              state={
                activeVendor.state ||
                activeVendor.primary_state ||
                activeVendor.payee_state
              }
              title="Vendor Relationship Graph"
              subtitle={activeVendor.opportunity_record_id ? "Recorded relationship context for the selected vendor." : "Reported payee-name context. Matching names do not establish a verified firm identity or client relationship."}
              compact
            />
          ) : null}

          <SectionCard
    title={selectedGroup && selectedGroup !== "All" ? `${selectedGroup} Vendor Directory` : "Live Vendor Directory"}
            subtitle={
              filters.state
                ? `Operational directory rows filtered to ${filters.state}.`
                : "Operational directory rows, separate from imported FEC payee groups."
            }
            right={<Badge tone="accent">{visibleRows.length} shown</Badge>}
          >
            <div className="vs-stack">
              {loading && fecLoading ? (
                <EmptyState text="Loading vendors..." />
              ) : visibleRows.length === 0 ? (
                <EmptyState text="No operational directory rows loaded for these filters." />
              ) : (
                <ShowMoreList
                  items={visibleRows}
                  initialCount={12}
                  showAllLabel={(count) => `Show All ${count} Vendors`}
                  className="vs-stack"
                  renderItem={(vendor) => {
                    const highlighted =
                      isFromExecutionBoard &&
                      filters.state &&
                      statesMatch(vendor.state || vendor.primary_state, filters.state);

                    return (
                      <VendorRow
                        vendor={vendor}
                        cycle={vendor.opportunity_cycle || filters.cycle}
                        taskState={taskStates[getActionKey({title:`Review ${vendor.name || vendor.vendor_name || "Unnamed Vendor"}`,state:vendor.state || vendor.primary_state || "Unknown",cycle:vendor.opportunity_cycle || filters.cycle})]}
                        highlighted={highlighted}
                        onCreateCommandTask={createVendorTask}
                        onInspectVendor={inspectSpendGroupVendor}
                      />
                    );
                  }}
                />
              )}
            </div>
          </SectionCard>
        </div>

        <div className="vs-stack">
          <div id="vendors-gaps">
          <SectionCard
            title="Active Coverage Gaps"
            subtitle="Open vendor coverage gaps that still require operational action."
            right={
              <Badge tone={gapCount ? "danger" : "accent"}>
                {gapCount ?? "—"} reported
              </Badge>
            }
          >
            <div className="vs-stack">
              {intelLoading ? (
                <EmptyState text="Loading vendor intelligence..." />
              ) : !effectiveIntel ? (
                <EmptyState text="Operational gap report unavailable." />
              ) : !effectiveIntel?.gaps?.length ? (
                <EmptyState text="No active vendor coverage gaps." />
              ) : (
                <ShowMoreList
                  items={effectiveIntel.gaps}
                  initialCount={6}
                  showAllLabel={(count) => `Show All ${count} Active Gaps`}
                  className="vs-stack"
                  renderItem={(gap) => <RiskRow item={gap} />}
                />
              )}
            </div>
          </SectionCard>
          </div>

          <SectionCard
            title="Resolved Gap History"
            subtitle="Vendor coverage gaps closed through completed execution tasks."
            right={<Badge tone="active">{resolvedGapCount ?? "—"} resolved</Badge>}
          >
            <div className="vs-stack">
              {intelLoading ? (
                <EmptyState text="Loading resolved vendor history..." />
              ) : !effectiveIntel ? (
                <EmptyState text="Resolved gap history unavailable." />
              ) : !effectiveIntel?.resolved_gaps?.length ? (
                <EmptyState text="No resolved vendor gaps reported." />
              ) : (
                <ShowMoreList
                  items={effectiveIntel.resolved_gaps}
                  initialCount={6}
                  showAllLabel={(count) => `Show All ${count} Resolved Gaps`}
                  className="vs-stack"
                  renderItem={(gap) => <ResolvedGapRow item={gap} />}
                />
              )}
            </div>
          </SectionCard>

          <div id="vendors-actions">
          <SectionCard
            title="Recommended Actions"
            subtitle="Create execution tasks directly from active vendor intelligence."
            right={
              <Badge tone="demo">
                {effectiveIntel?.recommended_actions?.length || 0} actions
              </Badge>
            }
          >
            <div className="vs-stack">
              {!effectiveIntel ? (
                <EmptyState text={intelLoading ? "Loading vendor actions..." : "Operational recommendations unavailable."} />
              ) : !effectiveIntel?.recommended_actions?.length ? (
                <EmptyState text="No recommended vendor actions reported." />
              ) : (
                <ShowMoreList
                  items={effectiveIntel.recommended_actions}
                  initialCount={6}
                  showAllLabel={(count) => `Show All ${count} Recommended Actions`}
                  className="vs-stack"
                  renderItem={(action, index) => {
                    const taskKey = getActionKey(action, index);

                    return (
                      <ActionTaskRow
                        action={action}
                        creating={creatingTaskId === taskKey}
                        taskExists={existingTaskIds.has(taskKey)}
                        onCreateTask={createVendorTask}
                      />
                    );
                  }}
                />
              )}
            </div>
          </SectionCard>
          </div>

          <CollapsibleSection
            id="vendors-executive-action-center"
            title="Executive Action Center"
            subtitle="Move vendor intelligence into execution workflows."
            defaultOpen={false}
            right={<Badge tone="active">Execution Handoff</Badge>}
          >
            <VendorExecutiveActionCenter
              selectedStateCoverage={selectedStateCoverage}
              selectedGroup={selectedGroup}
              activeVendor={activeVendor}
              createCoverageTask={createCoverageTask}
              createVendorTask={createVendorTask}
            />
          </CollapsibleSection>
        </div>
      </div>

      <BackToTopButton />
    <VendorOpportunityAction vendor={activeVendor} cycle={activeVendor?.opportunity_cycle || filters.cycle} />
    {activeVendor?.source === "sourced_company_directory" ? <p>This is a sourced company contact profile. No FEC payee identity or spending relationship has been linked.</p> : <SharedConsultantEvidencePanel kind="vendor" entityName={String(activeVendor?.vendor_name || activeVendor?.name || "")} cycle={String(filters.cycle || "")} contextKey={String(activeVendor?.id || activeVendor?.vendor_id || "")} />}
    </PageShell>
  );
}