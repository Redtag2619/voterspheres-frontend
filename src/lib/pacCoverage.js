export function pacShareLabel(row={}){
 const rows=Array.isArray(row.pac_contributions)?row.pac_contributions:[];
 const assessed=rows.length>0||(row.pac_coverage?.has_publication&&row.pac_coverage?.status==='scoped_scan_finished');
 if(!assessed)return 'Not assessed';
 const sum=rows.reduce((total,item)=>total+Number(item.amount||0),0);
 return Number(row.receipts)>0?`${Math.round(sum/Number(row.receipts)*100)}% observed`:'Receipts unavailable';
}
export function pacCoverageLabel(row={}){
 const labels={queued:'Queued — not started',no_qualifying_committee:'No qualifying committee found',attribution_review_required:'Attribution review required',not_checked:'Not checked',legacy_limited:'Legacy limited evidence',in_progress:'Scan in progress',failed:'Refresh failed',scoped_scan_finished:'Scoped scan finished',outside_scope:'Outside current scan scope',unavailable:'Coverage unavailable'};
 const coverage=row.pac_coverage||{};
 return labels[coverage.status]||(row.pac_contributions?.length?'Legacy limited evidence':'Not assessed');
}
