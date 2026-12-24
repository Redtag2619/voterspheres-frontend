// Full filtered aggregates and bounded payee-name rows are different scopes.
const count = value => Number.isSafeInteger(value) && value >= 0;
const money = value => typeof value === "number" && Number.isFinite(value);
const invalid = () => new Error("Imported spending summary is missing or invalid. Retry after checking the backend deployment.");

export function readSpendPayload(input, cycle) {
  const data = input?.data ?? input;
  const s = data?.summary;
  if (!data || data._live_fec !== true || String(data.cycle) !== String(cycle) ||
      !s || s.total_spend_scope !== "matching_visible_imported_records" ||
      s.national_completeness_certified !== false ||
      !["total_vendors", "active_vendors", "states_covered", "categories_covered", "returned_vendor_count"].every(k => count(s[k])) ||
      !money(s.total_spend) || s.active_vendors > s.total_vendors ||
      !Array.isArray(data.results) || s.returned_vendor_count !== data.results.length ||
      s.returned_vendor_count > s.total_vendors ||
      !Array.isArray(data.states) || data.states.length > s.states_covered ||
      !Array.isArray(data.categories) || data.categories.length > s.categories_covered ||
      data.states.some(r => !r || typeof r.state !== "string" || !count(r.vendor_count) || !count(r.transaction_count) || !money(r.total_amount)) ||
      data.categories.some(r => !r || typeof r.category !== "string" || !count(r.vendor_count) || !count(r.transaction_count) || !money(r.total_amount)) ||
      data.results.some(r => !r || r.source !== "fec_schedule_b" || typeof r.vendor_name !== "string" || !money(r.contract_value)) ||
      data.data_status !== (s.total_vendors ? "available" : "no_visible_imported_records") ||
      (!s.total_vendors && (s.total_spend !== 0 || s.states_covered !== 0 || s.categories_covered !== 0))) throw invalid();
  return data;
}

export function spendStatus(data, loading, error) {
  if (loading) return "Loading";
  if (error || !data) return "Unavailable";
  return data.data_status === "no_visible_imported_records" ? "No visible imports" : "Imported data";
}

export function spendMoney(value) {
  return money(value) ? value.toLocaleString("en-US", {style:"currency",currency:"USD"}) : "—";
}

export function spendGroupMetric(rows, ready) {
  if (!ready) return {count:null, spend:null};
  return {count:rows.length, spend:rows.length ? rows.reduce((sum,row)=>sum+row.contract_value,0) : null};
}

export function observedStateIndex(data, stateNames, normalizeState) {
  const index = new Map();
  for (const row of data?.states || []) {
    const abbr = normalizeState(row.state);
    if (!Object.prototype.hasOwnProperty.call(stateNames, abbr)) continue;
    // Do not add distinct counts across raw aliases: name groups can overlap.
    if (index.has(abbr)) index.set(abbr, null);
    else index.set(abbr, row);
  }
  return index;
}

export function stateEvidence(row, ambiguous = false) {
  if (!row) return {coverage_score:null, status:{label:ambiguous?"Multiple geographic groups":"Not observed",tone:"default",fill:"#374151",stroke:"#64748b"}};
  const n = row.vendor_count;
  // This is an evidence-depth indicator, not operational readiness or supplier availability.
  const score = Math.min(100,n*20);
  return {coverage_score:score,status:n>=5?{label:"Reported evidence",tone:"active",fill:"#166534",stroke:"#86efac"}:
    n>=3?{label:"Limited evidence",tone:"demo",fill:"#92400e",stroke:"#fbbf24"}:
    {label:"Low evidence",tone:"demo",fill:"#7f1d1d",stroke:"#fca5a5"}};
}
