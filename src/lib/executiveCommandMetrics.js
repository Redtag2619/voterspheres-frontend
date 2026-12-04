export function buildCommandStateMetrics(meta, missions, timeline, normalizeState) {
  const map = Object.fromEntries(Object.values(meta).map(state => [state.abbr, {
    state: state.abbr, source: "unavailable", mission_count: 0, event_count: 0,
    impact_percentage: null, confidence_percentage: null, risk_percentage: null,
    readiness_percentage: null, status: "monitoring", titles: []
  }]));
  const value = x => x == null || x === "" || !Number.isFinite(Number(x)) ? null : Math.max(0, Math.min(100, Number(x)));
  const maximum = (a, b) => b == null ? a : a == null ? b : Math.max(a,b);
  for (const mission of missions) {
    const row = map[normalizeState(mission.state_code || mission.state || mission.state_name || mission.geographic_scope)];
    if (!row) continue;
    row.mission_count++;
    for (const field of ["impact_percentage", "confidence_percentage", "risk_percentage"])
      row[field] = maximum(row[field], value(mission[field]));
    if (mission.title) row.titles.push(mission.title);
  }
  for (const row of Object.values(map)) {
    if ([row.impact_percentage,row.confidence_percentage,row.risk_percentage].some(x=>x!=null)) row.source="derived";
    if (row.risk_percentage != null) {
      row.readiness_percentage=100-row.risk_percentage;
      row.status=row.risk_percentage>=70?"critical":row.risk_percentage>=45?"watch":"active";
    }
  }
  for (const event of timeline) {
    const row=map[normalizeState(event.state_code || event.state || event.state_name)];
    if (row) row.event_count++;
  }
  return map;
}
