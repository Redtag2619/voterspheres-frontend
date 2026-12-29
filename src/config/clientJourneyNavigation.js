import { combinePoliticalNarrativeEntries } from "../lib/politicalNarrativeNavigation.js";

// Classify existing destinations by the client task. Keep their route/access metadata.
export function clientJourneyNavigation(sections, makeItem, makeSection) {
  const used=new Set();
  const entries=sections.flatMap(group=>group.items.map(entry=>({
    ...entry,
    visibility:group.visibility==='advanced'?'advanced':entry.visibility,
    adminOnly:Boolean(group.adminOnly||entry.adminOnly),
  })));
  const descriptions={
    '/power-rankings':'Compare reported public FEC candidate receipts by election cycle. Fundraising rank is not a win probability or influence rating.',
    '/influence':'Review your firm’s saved relationship scores and operational evidence.',
    '/live-intelligence-layer':'Inspect platform data health, feed readiness and launch diagnostics.',
  };
  const take=path=>{
    const entry=entries.find(e=>e.to===path);
    if(!entry)throw new Error('Journey navigation route missing: '+path);
    used.add(path);
    return descriptions[path]?{...entry,description:descriptions[path]}:entry;
  };
  used.add('/research-to-opportunity');
  const guide=entries.find(e=>e.to==='/research-to-opportunity')||makeItem('Research to Opportunity','/research-to-opportunity','A practical guide from research to a confirmed outcome.',{featured:true});
  const groups=[
    makeSection('Start here','Open the guide or review your daily workspace and campaign overview.','/research-to-opportunity',[
      guide,take('/executive-workspace'),take('/campaign-workspace/overview'),take('/executive-intelligence'),
    ],{featured:true,shortLabel:'Start'}),
    makeSection('Research','Find people and organizations, review evidence and compare political conditions.','/candidates',[
      take('/candidates'),
      entries.some(e=>e.to==='/consultants')?take('/consultants'):makeItem('Consultants','/consultants','Research consultants before opening a source-linked opportunity.'),
      take('/vendors'),take('/executive-polling-intelligence'),take('/campaign-finance-intelligence'),take('/fundraising'),take('/donors'),take('/power-rankings'),
      take('/map'),combinePoliticalNarrativeEntries(take('/political-signals'),take('/narrative-intelligence')),take('/endorsements'),take('/dark-money-exposure'),take('/political-intelligence'),take('/influence'),take('/relationship-graph'),take('/coalitions'),
      take('/forecast'),take('/predictive-campaign-simulation'),take('/national-political-digital-twin'),take('/executive-ai-command-platform'),take('/political-intelligence-fabric'),take('/platform-intelligence'),take('/search'),
    ]),
    makeSection('Opportunities','Create and maintain opportunities, evaluate recommended actions and manage the consulting business.','/revenue-pipeline',[
      take('/revenue-pipeline'),take('/opportunity-engine'),take('/campaign-opportunity-heatmap'),take('/executive-decision-intelligence'),take('/strategy'),take('/strategic-advisor'),take('/business-suite'),take('/revenue-intelligence'),
    ]),
    makeSection('Execution','Assign work, manage responses and coordinate campaign delivery.','/command-center',[
      take('/command-center'),take('/task-ownership'),take('/campaign-crm'),take('/mission-control'),take('/war-room'),take('/ai-tactical'),take('/narrative-response'),take('/signal-matching'),take('/campaign-operations-studio'),take('/autonomous-campaign-operations'),
      take('/state-operations'),take('/state-operations-map'),take('/operations-map'),take('/national-command'),take('/mailops'),take('/notifications'),
    ]),
    makeSection('Reports & clients','Create and share deliverables and manage client access.','/intelligence-reports',[
      take('/intelligence-reports'),take('/report-exports'),take('/client-portal-admin'),
    ],{shortLabel:'Reports'}),
  ];
  // Keep legacy/health/account tools here. Unknown future tools are retained rather than lost.
  const supporting=sections.filter(group=>!group.adminOnly).flatMap(group=>group.items.filter(entry=>!used.has(entry.to)).map(entry=>({...entry,visibility:group.visibility==='advanced'?'advanced':entry.visibility,description:descriptions[entry.to]||entry.description})));
  const order=['/billing','/dashboard','/live-intelligence-layer','/live-data-refresh'];
  supporting.sort((a,b)=>(order.includes(a.to)?order.indexOf(a.to):order.length)-(order.includes(b.to)?order.indexOf(b.to):order.length));
  return [...groups,...(supporting.length?[makeSection('More tools','Subscription settings, legacy views and specialist data-health tools.',supporting[0].to,supporting,{shortLabel:'More tools'})]:[]),...sections.filter(group=>group.adminOnly)];
}
