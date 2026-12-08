import {pacCoverageLabel} from '../../lib/pacCoverage.js';
export default function PacCoverageNotice({row}){
 const coverage=row?.pac_coverage;
 return <div className="vs-banner" style={{border:'1px solid rgba(251,146,60,.4)',padding:14,borderRadius:14,marginBottom:14,lineHeight:1.6}}>
  <strong>{row?pacCoverageLabel(row):'PAC / committee coverage is limited'}</strong>
  <div>Amounts represent observed other-political-committee receipts, not total PAC support or independent expenditures. Missing evidence is unknown, not a verified zero. A finished scan covers only its stated scope.</div>
  {coverage?.status==='no_qualifying_committee'?<div>No qualifying authorized/principal committee was found. Contributions remain unknown; this is not a verified zero. {coverage.next_due_at?`Recheck due: ${new Date(coverage.next_due_at).toLocaleString()}`:''}</div>:null}
  {coverage?.status==='attribution_review_required'?<div>Committee linkage requires review before receipts can be attributed. Automatic collection is blocked; any prior publication remains visible.</div>:null}
  {coverage?.scope?<div>{coverage.scope}</div>:null}
  {coverage?.published_at?<div>Published: {new Date(coverage.published_at).toLocaleString()} · Receipt cutoff: {coverage.cutoff}{coverage.stale?' · Refresh overdue':''}{coverage.refresh_in_progress?' · Refresh in progress; prior publication shown':''}</div>:null}
  {row?.pac_coverage_search_note?<div>{row.pac_coverage_search_note}</div>:null}
 </div>;
}
