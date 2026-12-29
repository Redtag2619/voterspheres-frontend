// NI.1.4 — one discovery item, two existing route permissions.
// The identifiers here are navigation metadata, never authorization.
export const POLITICAL_NARRATIVE_NAV_ID = "political-narrative-intelligence";
export const POLITICAL_NARRATIVE_LABEL = "Political & Narrative Intelligence";
export const ALL_SIGNALS_PATH = "/political-signals";
export const NEWS_NARRATIVE_PATH = "/narrative-intelligence";
const ROUTES = Object.freeze([ALL_SIGNALS_PATH, NEWS_NARRATIVE_PATH]);
const cleanPath = value => String(value ?? "").split(/[?#]/,1)[0].replace(/\/+$/,"") || "/";
export function isPoliticalNarrativeEntry(entry) {
  return entry?.navigationId === POLITICAL_NARRATIVE_NAV_ID;
}
export function combinePoliticalNarrativeEntries(all, news) {
  if (all?.to !== ALL_SIGNALS_PATH || news?.to !== NEWS_NARRATIVE_PATH ||
      all.visibility !== news.visibility || all.adminOnly !== news.adminOnly) {
    throw new Error("Political narrative navigation metadata is inconsistent.");
  }
  return {
    ...all,
    navigationId: POLITICAL_NARRATIVE_NAV_ID,
    label: POLITICAL_NARRATIVE_LABEL,
    description: "Review recorded political developments, public news, and source evidence in one interface.",
    keywords: [all.keywords, news.keywords, "political signals", "political news signals", "narrative intelligence", "public news", "media coverage", NEWS_NARRATIVE_PATH].filter(Boolean).join(" "),
    featured: Boolean(all.featured || news.featured),
    routeAliases: [...ROUTES],
  };
}
export function resolvePoliticalNarrativeEntry(entry, canAccess) {
  if (!isPoliticalNarrativeEntry(entry) || typeof canAccess !== "function") return null;
  // Independently evaluate each existing route; ignore any caller-supplied aliases.
  const allowed = ROUTES.filter(path => canAccess(path) === true);
  if (!allowed.length) return null;
  return {...entry, to: allowed[0], routeAliases: allowed};
}
export function navigationEntryMatches(entry, pathname) {
  if (!entry) return false;
  // Leave matching of unrelated menu items equivalent to the original shell.
  if (!isPoliticalNarrativeEntry(entry)) return pathname === String(entry.to || "").split("?")[0];
  const path = cleanPath(pathname);
  return ROUTES.includes(path) && Array.isArray(entry.routeAliases) && entry.routeAliases.includes(path);
}
export function navigationDestination(entry, pathname) {
  // When already in either authorized view, keep NavLink active (including aria-current).
  return isPoliticalNarrativeEntry(entry) && navigationEntryMatches(entry, pathname)
    ? cleanPath(pathname) : entry.to;
}
export function expandPoliticalNarrativeTourEntries(entry) {
  if (!isPoliticalNarrativeEntry(entry)) return [entry];
  // Tour views retain their existing route identities even though the menu is consolidated.
  return [
    {...entry,to:ALL_SIGNALS_PATH,label:POLITICAL_NARRATIVE_LABEL+" — All signals"},
    {...entry,to:NEWS_NARRATIVE_PATH,label:POLITICAL_NARRATIVE_LABEL+" — News & narratives"},
  ];
}
