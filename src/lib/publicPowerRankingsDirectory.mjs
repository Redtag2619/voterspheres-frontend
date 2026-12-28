export const electionCycles = ["2026", "2028", "2030", "2032"];
export const pageSizes = [25, 50, 100];
export const emptyFilters = Object.freeze({q: "", state: "", office: "", party: ""});
const schema = "public-power-rankings-directory-v1";
const idPattern = /^(?:[HSP][0-9][A-Z]{2}[0-9]{5}|P[0-9]{8})$/;

export function buildDirectoryQuery(cycle, limit, offset, filters) {
  return {
    cycle: String(cycle), limit, offset,
    q: String(filters?.q || "").trim(),
    state: String(filters?.state || "").trim().toUpperCase(),
    office: String(filters?.office || "").trim(),
    party: String(filters?.party || "").trim()
  };
}
export function fecFilingsUrl(id, cycle) {
  const value = String(id || "").trim().toUpperCase();
  if (!idPattern.test(value)) return null;
  const query = electionCycles.includes(String(cycle)) ? `cycle=${cycle}&tab=filings` : "tab=filings";
  return `https://www.fec.gov/data/candidate/${value}/?${query}`;
}
function badResponse() {
  return Error("The rankings response could not be validated for this search. Refresh or try again.");
}
export function readDirectoryPage(payload, expected) {
  if (!payload || payload.ok !== true || payload.schema !== schema ||
      payload.cycle !== Number(expected.cycle) || payload.limit !== expected.limit ||
      payload.offset !== expected.offset || !payload.filters ||
      ["q","state","office","party"].some(key => payload.filters[key] !== expected[key]) ||
      !Number.isSafeInteger(payload.total_national) || !Number.isSafeInteger(payload.total_matches) ||
      payload.total_national < 0 || payload.total_matches < 0 || payload.total_matches > payload.total_national ||
      !Array.isArray(payload.results) ||
      payload.results.length !== Math.min(expected.limit, Math.max(payload.total_matches - expected.offset, 0))) {
    throw badResponse();
  }
  let prior = 0;
  const ids = new Set();
  const rows = payload.results.map(row => {
    if (!row || !idPattern.test(row.candidate_id) || ids.has(row.candidate_id) ||
        Number(row.election_year) !== Number(expected.cycle) || !/fec/i.test(String(row.source || "")) ||
        !Number.isSafeInteger(row.rank) || row.rank <= prior || row.rank > payload.total_national ||
        (payload.total_matches === payload.total_national && row.rank !== expected.offset + ids.size + 1)) throw badResponse();
    // Keep the national rank provided by the server, including gaps in filtered pages.
    prior = row.rank;
    ids.add(row.candidate_id);
    return {
      rank: row.rank, id: row.candidate_id, name: String(row.name || row.candidate_id),
      state: row.state, office: row.office, party: row.party, cycle: row.election_year,
      receipts: row.receipts, cash: row.cash_on_hand, coverage: row.coverage_end_date, source: row.source
    };
  });
  return { rows, totalNational: payload.total_national, totalMatches: payload.total_matches };
}
