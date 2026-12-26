// PR.4.1: Dashboard-only response interpretation. Never synthesize source records.
export const DASHBOARD_TIMEOUT_MS = 20_000;
const rowKeys = ['feed', 'battlegrounds', 'leaderboard', 'vendors'];
const arrayKeys = ['metrics', ...rowKeys];
const knownStates = new Set(['ready', 'empty', 'degraded', 'unavailable', 'unknown']);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const scalar = value => (typeof value === 'string' && value.trim() !== '') || (typeof value === 'number' && Number.isFinite(value));
const validMetric = row => object(row) && typeof row.label === 'string' && row.label.trim() && scalar(row.value);
const validRow = row => object(row);
export function emptyDashboardData(status = 'unknown') {
  return {metrics: [], feed: [], battlegrounds: [], leaderboard: [], vendors: [], fundraisingSummary: null, data_status: status, source_status: []};
}
export function normalizeDashboardResponse(payload) {
  if (!object(payload) || payload.ok === false || payload.success === false) return emptyDashboardData('unavailable');
  let malformed = false;
  const result = emptyDashboardData();
  for (const key of arrayKeys) {
    const valid = key === 'metrics' ? validMetric : validRow;
    if (!Array.isArray(payload[key])) { malformed = true; continue; }
    result[key] = payload[key].filter(valid);
    if (result[key].length !== payload[key].length) malformed = true;
  }
  if (object(payload.fundraisingSummary)) result.fundraisingSummary = payload.fundraisingSummary;
  else if (payload.fundraisingSummary != null) malformed = true;
  if (Array.isArray(payload.source_status)) {
    result.source_status = payload.source_status.filter(object);
    if (result.source_status.length !== payload.source_status.length) malformed = true;
  } else if (payload.source_status != null) malformed = true;
  const status = knownStates.has(payload.data_status) ? payload.data_status : 'unknown';
  const sourceError = result.source_status.some(row => !scalar(row.status) || ['error','failed','unavailable','degraded','unknown'].includes(String(row.status || '').toLowerCase()));
  const hasRows = rowKeys.some(key => result[key].length);
  if (status === 'unavailable') return {...emptyDashboardData('unavailable'),source_status:result.source_status};
  if (status === 'unknown') result.data_status = 'unknown';
  else if (status === 'degraded' || malformed || sourceError || (status === 'empty' && hasRows) || (status === 'ready' && !hasRows && result.metrics.length === 0)) result.data_status = 'degraded';
  else result.data_status = status;
  return result;
}
export function dashboardPresentation(loading, dataStatus) {
  if (loading) return {status:'loading',label:'Loading',complete:false,scoreAllowed:false};
  if (dataStatus === 'ready') return {status:'ready',label:'Sources available',complete:true,scoreAllowed:true};
  if (dataStatus === 'empty') return {status:'empty',label:'No source records',complete:true,scoreAllowed:false};
  if (dataStatus === 'degraded') return {status:'degraded',label:'Partial data',complete:false,scoreAllowed:false};
  if (dataStatus === 'unavailable') return {status:'unavailable',label:'Unavailable',complete:false,scoreAllowed:false};
  return {status:'unknown',label:'Source health unknown',complete:false,scoreAllowed:false};
}
export function dashboardCount(view, value, suffix = '') {
  return (view.complete ? String(value) : '—') + suffix;
}
export function dashboardEmptyText(view, loadedEmptyMessage) {
  if (view.status === 'loading') return 'Loading dashboard…';
  if (view.status === 'empty') return 'No source records were reported.';
  if (view.complete) return loadedEmptyMessage;
  return view.status === 'unavailable' ? 'Dashboard data unavailable. Use Refresh Dashboard to retry.' : 'No records returned for this panel; source coverage is incomplete or unverified.';
}
export function dashboardMoney(value) {
  if (!scalar(value)) return 'Not reported';
  const amount = Number(value);
  return Number.isFinite(amount) ? '$' + amount.toLocaleString() : 'Not reported';
}
export function dashboardErrorMessage(error) {
  const status = error?.response?.status;
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT' || status === 504) return 'Dashboard data did not load in time. Refresh Dashboard to retry.';
  if (status === 401) return 'Your session may have expired. Sign in again, then refresh the dashboard.';
  if (status === 403) return 'Dashboard access is not available for this account.';
  return 'Dashboard data is temporarily unavailable. Refresh Dashboard to retry.';
}
// One explicit GET per load. No automatic retries or global client changes.
export async function readDashboard(api, signal) {
  const response = await api.get('/intelligence/dashboard', {timeout:DASHBOARD_TIMEOUT_MS,signal});
  return normalizeDashboardResponse(response?.data);
}
