import {patchScope, workflowHref} from "./workflowScope.js";

export function candidateCycleFilters(scope, search, fallbackCycle) {
  const query = new URLSearchParams(search);
  return {
    cycle: scope.cycle || String(fallbackCycle),
    q: query.get("q") || "",
    state: scope.state || "",
    office: scope.office || "",
    party: scope.party || "",
  };
}

// One navigation writes both workflow fields and the page-local search query.
export function candidateFilterHref(location, scope, previous, next, workspaceId) {
  const changedCycle = String(previous.cycle) !== String(next.cycle);
  const patch = Object.fromEntries(["cycle", "state", "office", "party"].map(key => [key, next[key] || ""]));
  if (changedCycle) patch.candidate_id = "";
  const query = new URLSearchParams(location.search);
  if (next.q) query.set("q", next.q); else query.delete("q");
  if (changedCycle) {
    query.delete("candidate");
    query.delete("context");
  }
  return workflowHref(location.pathname + "?" + query.toString(), patchScope(scope, patch), workspaceId) + (location.hash || "");
}
