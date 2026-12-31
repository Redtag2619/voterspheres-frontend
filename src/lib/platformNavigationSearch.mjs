// SR.1.3.1 — presentation only. Pass entries from the existing access filter,
// never the unfiltered route catalog. No new authorization decisions are made here.
export function sectionStartDestination(section) {
  const entries = section?.items || [];
  return entries.find(item => item.to === section.startAt)?.to || entries[0]?.to || null;
}

const normalize = value => String(value ?? "").normalize("NFKD")
  .replace(/\p{M}/gu, "").toLowerCase().replace(/&/g, " and ")
  .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");

export function searchNavigationEntries(entries, query) {
  const phrase = normalize(String(query ?? "").slice(0, 160));
  if (!phrase) return { total: 0, results: [] };
  const terms = [...new Set(phrase.split(" "))];
  const matches = [];
  const seen = new Set();
  for (const [index, item] of (entries || []).entries()) {
    if (!item?.to || seen.has(item.to)) continue;
    seen.add(item.to);
    const label = normalize(item.label);
    const keywords = normalize(item.keywords);
    const path = normalize(item.to);
    const description = normalize(item.description);
    const section = normalize(item.section);
    const text = [label, keywords, path, description, section].join(" ");
    if (!terms.every(term => text.includes(term))) continue;
    // Prioritize the actual page title, then route/keywords, then descriptive text.
    let score = label === phrase ? 1000 : label.startsWith(phrase) ? 500 : label.includes(phrase) ? 250 : 0;
    for (const term of terms) {
      score += label.split(" ").includes(term) ? 60 : label.includes(term) ? 35 : 0;
      score += path.includes(term) ? 15 : 0;
      score += keywords.includes(term) ? 12 : 0;
      score += description.includes(term) ? 3 : 0;
      score += section.includes(term) ? 1 : 0;
    }
    matches.push({ item, score, index });
  }
  matches.sort((a, b) => b.score - a.score || a.index - b.index);
  return { total: matches.length, results: matches.slice(0, 12).map(match => match.item) };
}
