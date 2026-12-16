// Relocate existing entries rather than recreating their access metadata.
export function clientJourneyNavigation(sections, makeItem, makeSection) {
  const used=new Set();
  const take=path=>{
    const entry=sections.flatMap(g=>g.items).find(e=>e.to===path);
    if (!entry) throw new Error('Journey navigation route missing: '+path);
    used.add(path); return entry;
  };
  const groups=[
    makeSection('Start here','Follow research through to an owned opportunity and a recorded outcome.','/research-to-opportunity',[
      makeItem('Research to Opportunity','/research-to-opportunity','A practical guide from research to a confirmed outcome.',{featured:true}),
    ],{featured:true,shortLabel:'Start'}),
    makeSection('Research','Find people and organizations, then review the supporting information.','/candidates',[
      take('/candidates'),makeItem('Consultants','/consultants','Research consultants before opening a source-linked opportunity.'),take('/vendors'),take('/political-intelligence'),take('/campaign-finance-intelligence'),take('/power-rankings'),
    ]),
    makeSection('Opportunities','Create from a research record, assign an owner and maintain the opportunity through Won or Lost.','/revenue-pipeline',[
      take('/revenue-pipeline'),take('/opportunity-engine'),
    ]),
    makeSection('Execution','Assign follow-up work, track completion and coordinate delivery.','/command-center',[
      take('/command-center'),take('/task-ownership'),take('/campaign-crm'),take('/mailops'),
    ]),
    makeSection('Reports & clients','Review findings, share deliverables and manage client access.','/intelligence-reports',[
      take('/intelligence-reports'),take('/report-exports'),take('/client-portal-admin'),
    ],{shortLabel:'Reports'}),
  ];
  const remainder=sections.map(group=>{
    const items=group.items.filter(entry=>!used.has(entry.to));
    return {...group,items,startAt:items.some(entry=>entry.to===group.startAt)?group.startAt:items[0]?.to};
  }).filter(group=>group.items.length);
  const supporting=remainder.filter(group=>!group.adminOnly);
  const supportingItems=supporting.flatMap(group=>group.items.map(entry=>({...entry,visibility:group.visibility==='advanced'?'advanced':entry.visibility})));
  return [...groups, ...(supportingItems.length?[makeSection('More tools','Executive overviews, additional intelligence, campaign tools and firm operations.',supportingItems[0].to,supportingItems,{shortLabel:'More tools'})]:[]), ...remainder.filter(group=>group.adminOnly)];
}
