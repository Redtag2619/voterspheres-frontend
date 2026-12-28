// Consistent with the federal cycle selector on Power Rankings.
export const ELECTION_MAP_CYCLES = Object.freeze(["2026", "2028", "2030", "2032"]);

function requireCycle(cycle) {
  if (!ELECTION_MAP_CYCLES.includes(cycle)) throw new Error("Unsupported election map year.");
  return Number(cycle);
}

export function validateElectionMap(payload, selectedCycle) {
  const cycle = requireCycle(selectedCycle);
  const validCount = value => Number.isSafeInteger(value) && value >= 0;
  if (!payload || payload.ok !== true || payload.cycle !== cycle ||
      !validCount(payload.candidate_rows_considered) ||
      !Number.isSafeInteger(payload.candidate_row_limit) || payload.candidate_row_limit < 1 ||
      payload.candidate_rows_considered > payload.candidate_row_limit ||
      payload.candidate_row_limit_reached !== (payload.candidate_rows_considered === payload.candidate_row_limit) ||
      !Array.isArray(payload.battlegrounds) || !payload.summary ||
      !validCount(payload.summary.trackedStates) ||
      payload.summary.overlays !== payload.battlegrounds.length ||
      payload.battlegrounds.some(row =>
        !row || row.cycle !== cycle || typeof row.state !== "string" ||
        typeof row.office !== "string" || !Array.isArray(row.candidates) ||
        row.candidates.some(candidate => !candidate || candidate.election_year !== cycle)
      ) ||
      payload.summary.trackedStates !== new Set(payload.battlegrounds.map(row => row.state)).size ||
      (payload.candidate_rows_considered === 0 && payload.battlegrounds.length !== 0) ||
      (payload.candidate_rows_considered > 0 && payload.battlegrounds.length === 0)) {
    throw new Error("The election map response does not match the selected election year or coverage contract.");
  }
  return payload;
}

export async function readElectionMap(api, cycle) {
  requireCycle(cycle);
  const response = await api.get("/intelligence/map", {
    timeout: 8000,
    params: { cycle },
  });
  return validateElectionMap(response?.data, cycle);
}

// Existing donor responses are not required to echo a cycle. Keep that
// compatibility, but reject contradictory cycle metadata whenever it exists.
export function validateDonorCycle(payload, selectedCycle) {
  const cycle = requireCycle(selectedCycle);
  if (!payload || payload.ok === false || !Array.isArray(payload.results)) {
    throw new Error("Donor data is unavailable.");
  }
  for (const row of [payload, payload.summary, ...payload.results]) {
    if (!row) continue;
    for (const field of ["cycle", "election_year"]) {
      const value = row[field];
      if (value != null && value !== "" &&
          ((typeof value !== "number" && typeof value !== "string") || Number(value) !== cycle)) {
        throw new Error("Donor data does not match the requested election year.");
      }
    }
  }
  return payload;
}
