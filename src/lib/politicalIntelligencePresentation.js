import {graphNeighborhood,graphText,graphState,graphCycle,GRAPH_STATES,normalizeGraphState,typeLabel} from './politicalGraphExplorer.js';
export function readableGraphFacts(raw={}) {
  const meta=raw.meta??raw.metadata??{};
  const state=normalizeGraphState(graphState(raw));
  const value=key=>graphText(raw[key]??meta[key]);
  return [...(value('data_scope')?[['Data scope',value('data_scope')]]:[]),...(value('identity_status')?[['Identity',value('identity_status')]]:[]),['State',GRAPH_STATES[state]||state||'Not recorded'],['Election cycle',graphCycle(raw)||'Not recorded'],['Status',value('status')||'Not recorded'],['Supplied status or risk label',value('risk')||'Not recorded'],['Organization',value('organization')||'Not recorded']];
}
export function recordOverview(graph,id,filters={}) {
  const n=graphNeighborhood(graph,id,filters);if(!n.focus)return null;
  const type=n.focus.type;
  const descriptions={firm:'This is the firm overview. Its connections group the workspaces, clients and activity included in this response.',state:'This state groups records by their saved geography. Sharing a state does not establish a business or political relationship.',signal:'This is a saved intelligence signal. Review its summary and source before deciding whether action is needed.',task:'This is a saved task. Review its recorded priority and status in the details.',report:'This is a saved report record. Its status describes the report, not political risk.',client:'This is a saved client record. Its connections show linked activity included in this response.'};
  return {description:(n.focus.raw.meta?.data_scope?.startsWith('Shared public')?n.focus.raw.meta.summary:null)||descriptions[type]||`This is a saved ${typeLabel(type).toLowerCase()} record. Its connections show how it is linked to other available records.`,neighbors:n.neighbors.length,relationships:n.edges.length+n.selfEdges.length,guidance:n.neighbors.length?'Read the relationship labels, then open a record or connection for its supporting details. A saved link alone does not verify a payment, endorsement or influence.':'No connected records match these filters. Try clearing the connection filters; this does not establish that no relationships exist.'};
}
