export function recommendationText(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
  if (Array.isArray(value)) return value.map(recommendationText).filter(Boolean).join('\n');
  if (value && typeof value === 'object') return ['title','action','description','detail','text'].map(key => recommendationText(value[key])).filter(Boolean).join('\n');
  return '';
}
export function recommendationView(item) {
  if (typeof item === 'string') return {title:recommendationText(item) || 'Recommended action', fields:[]};
  const row = item && typeof item === 'object' ? item : {};
  const title = recommendationText(row.title || row.action || row.recommendation || row.detail) || 'Recommended action';
  const definitions = [
    ['Action', row.action], ['Recommendation', row.recommendation],
    ['Details', row.detail], ['Additional details', row.details], ['Description', row.description], ['Summary', row.summary],
    ['Why', row.why], ['Rationale', row.rationale], ['Reason', row.reason],
    ['Steps', row.steps], ['Next steps', row.next_steps],
    ['Priority', row.priority], ['Category', row.category], ['Type', row.type],
    ['Owner', row.owner], ['State', row.state], ['Status', row.status],
  ];
  const fields = definitions.map(([label,value]) => ({label,text:recommendationText(value)})).filter(field=>field.text && field.text !== title);
  return {title,fields};
}
export function selectedReportRecommendation(report, selection) {
  const items = report?.sections?.recommended_actions;
  if (!selection || selection.report !== report || !Array.isArray(items) || !Number.isInteger(selection.index) || selection.index < 0 || selection.index >= items.length || items[selection.index] !== selection.item) return null;
  return {index:selection.index, ...recommendationView(selection.item)};
}
