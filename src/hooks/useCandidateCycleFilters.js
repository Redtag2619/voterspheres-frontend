import {useCallback, useMemo, useRef} from "react";
import {useLocation, useNavigate} from "react-router-dom";
import {useWorkflowScope} from "../context/WorkflowScopeContext.jsx";
import {candidateCycleFilters, candidateFilterHref} from "../lib/candidateCycleFilters.js";

export function useCandidateCycleFilters(defaults) {
  const {scope, activeWorkspaceId} = useWorkflowScope();
  const location = useLocation();
  const navigate = useNavigate();
  const fallbackCycle = useRef(defaults.cycle).current;
  const filters = useMemo(() => candidateCycleFilters(scope, location.search, fallbackCycle), [scope, location.search, fallbackCycle]);
  const latest = useRef(filters);
  latest.current = filters;
  const setFilters = useCallback(update => {
    const previous = latest.current;
    const next = typeof update === "function" ? update(previous) : update;
    latest.current = next;
    navigate(candidateFilterHref(location, scope, previous, next, activeWorkspaceId), {replace: true});
  }, [location, scope, activeWorkspaceId, navigate]);
  return [filters, setFilters];
}
