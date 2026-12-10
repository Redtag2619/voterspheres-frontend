export const REPORT_PURPOSES={
 daily_brief:'Current execution priorities, signals, stakeholder follow-ups and response queue.',
 executive_summary:'Workspace decision overview, vendor delivery constraints and executive review requests.',
 state_report:'Only operational records explicitly tagged to the selected state. A state code is required.',
 donor_report:'Fundraising-related tasks, CRM follow-ups and signals. Donor-ledger totals are not available from this operational source.',
 opposition_watch:'Explicitly opposition-tagged signals and review work. This does not certify outside-party relationships or conflicts.',
 rapid_response:'Stored response cases, urgent signals and response-specific ownership tasks.'
};
export function generatedReportFromResponse(result,payload){
 const report=result?.report;
 if(!report?.id||report.report_type!==payload.report_type||String(report.state??'').toUpperCase()!==String(payload.state??'').trim().toUpperCase()||report.sections?.generator_version!=='typed_reports_v1'||report.sections?.report_type!==payload.report_type||typeof report.report_body!=='string'||!report.report_body.trim())throw Error('The generated report does not match the requested type and scope. Confirm the updated backend is Live and retry.');
 return report;
}
