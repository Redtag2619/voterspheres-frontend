import {useEffect, useRef, useState} from "react";
import ResponsiveRow from "../ui/ResponsiveRow";
import Badge from "../ui/Badge";
import EmptyState from "../ui/EmptyState";
import ShowMoreList from "../ui/ShowMoreList";
import {recommendationText, recommendationView, selectedReportRecommendation} from "../../lib/reportRecommendations.js";

export default function ReportRecommendations({report}) {
  const [selection, setSelection] = useState(null);
  const detailRef = useRef(null);
  const triggers = useRef([]);
  const items = Array.isArray(report?.sections?.recommended_actions) ? report.sections.recommended_actions : [];
  const selected = selectedReportRecommendation(report, selection);
  useEffect(() => { setSelection(null); }, [report]);
  useEffect(() => {
    if (!selected) return;
    detailRef.current?.focus({preventScroll:true});
    detailRef.current?.scrollIntoView({behavior:"smooth", block:"start"});
  }, [selection, report]);
  function close() {
    const trigger = triggers.current[selected?.index];
    setSelection(null);
    trigger?.focus();
  }
  if (!items.length) return <EmptyState text="No recommended actions in the selected report." />;
  return (
    <div className="reports-stack">
      <style>{`
        .report-recommendation-card{position:relative;border-radius:20px;min-width:0}
        .report-recommendation-trigger{position:absolute;inset:0;z-index:1;width:100%;height:100%;border:0;border-radius:inherit;background:transparent;cursor:pointer}
        .report-recommendation-trigger:hover{box-shadow:inset 0 0 0 1px rgba(251,146,60,.55)}
        .report-recommendation-trigger:focus-visible{outline:2px solid #fb923c;outline-offset:3px}
        .report-recommendation-detail{padding:18px;border:1px solid rgba(251,146,60,.45);border-radius:20px;min-width:0;scroll-margin-top:140px;overflow-wrap:anywhere}
        .report-recommendation-detail:focus{outline:2px solid #fb923c;outline-offset:3px}
        .report-recommendation-detail h3{margin:0 0 10px}.report-recommendation-detail p{color:var(--vs-text-muted,#94a3b8)}
        .report-recommendation-detail dt{font-weight:800;margin-top:14px}.report-recommendation-detail dd{margin:5px 0 0;white-space:pre-wrap;line-height:1.6}
      `}</style>
      {selected ? (
        <section id="report-recommendation-detail" className="report-recommendation-detail" ref={detailRef} tabIndex={-1} aria-labelledby="report-recommendation-heading">
          <h3 id="report-recommendation-heading">{selected.title}</h3>
          <p>From: {recommendationText(report?.title) || "Selected intelligence report"}</p>
          {selected.fields.length ? <dl>{selected.fields.map(field => <div key={field.label}><dt>{field.label}</dt><dd>{field.text}</dd></div>)}</dl> : <p>No additional detail is stored for this recommendation.</p>}
          <button type="button" className="vs-button vs-button-secondary" onClick={close}>Close recommendation</button>
        </section>
      ) : null}
      <ShowMoreList items={items} initialCount={8} showAllLabel={count => `Show All ${count} Recommendations`} className="reports-stack"
        renderItem={(item,index) => {
          const view = recommendationView(item);
          return (
            <div className="report-row report-recommendation-card">
              <ResponsiveRow title={view.title} subtitle={recommendationText(item?.why || item?.summary || item?.description) || "View the recommendation stored in this report."}
                meta={[
                  {label:"Type",value:recommendationText(item?.priority || item?.category || item?.type) || "Recommendation"},
                  {label:"Owner",value:recommendationText(item?.owner) || "Not provided"},
                  {label:"State",value:recommendationText(item?.state) || "Not provided"},
                  {label:"Status",value:recommendationText(item?.status) || "Not provided"},
                ]}
                right={<Badge tone={selected?.index === index ? "active" : "accent"}>{selected?.index === index ? "Selected" : "View"}</Badge>}
              />
              <button ref={node => {triggers.current[index] = node;}} type="button" className="report-recommendation-trigger"
                aria-label={`View recommendation: ${view.title}`} aria-expanded={selected?.index === index} aria-controls={selected?.index === index ? "report-recommendation-detail" : undefined}
                onClick={() => setSelection({report,index,item})} />
            </div>
          );
        }}
      />
    </div>
  );
}
