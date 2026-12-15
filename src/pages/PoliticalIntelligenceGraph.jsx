import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {useWorkflowFilters} from '../context/WorkflowScopeContext.jsx';
import {api} from '../services/api';
import PageShell from '../components/ui/PageShell';
import SectionCard from '../components/ui/SectionCard';
import {recordOverview, readableGraphFacts} from '../lib/politicalIntelligencePresentation.js';
import PoliticalNetworkExplorer from '../components/graphs/PoliticalNetworkExplorer.jsx';
import '../components/graphs/PoliticalNetworkExplorer.css';
import {normalizePoliticalGraph,graphNodeMatches,searchableGraphNodes,graphText,graphLabel,typeLabel,graphCycle,graphState,normalizeGraphState,GRAPH_STATES,graphLatestRequest,graphPage} from '../lib/politicalGraphExplorer.js';

export default function PoliticalIntelligenceGraph() {
  const [filters,setFilters]=useWorkflowFilters({q:'',state:'',type:'',risk:''});
  const [recordPage,setRecordPage]=useState(0);
  const [relationship,setRelationship]=useState(''),[cycle,setCycle]=useState(''),[focusId,setFocusId]=useState(''),[resetToken,setResetToken]=useState(0);
  const [status,setStatus]=useState({scope:'',loading:true,data:null,error:'',fetchedAt:null});
  const requests=useRef(null);if(!requests.current)requests.current=graphLatestRequest();
  const scope=String(filters.state||'');
  const requestScope=JSON.stringify({state:scope,cycle});
  const load=useCallback(()=>{
    setStatus({scope:requestScope,loading:true,data:null,error:'',fetchedAt:null});
    requests.current.run(async()=>normalizePoliticalGraph(await api.politicalIntelligenceGraph({cycle})),
      data=>{setStatus({scope:requestScope,loading:false,data,error:'',fetchedAt:new Date().toISOString()});setFocusId(current=>data.nodes.some(n=>n.id===current)?current:data.nodes[0]?.id||'');},
      error=>setStatus({scope:requestScope,loading:false,data:null,error:error?.response?.data?.error||error?.message||'Unable to load the graph. Please retry.',fetchedAt:null}));
  },[scope,cycle,requestScope]);
  useEffect(()=>{load();return()=>requests.current.cancel();},[load]);
  const graph=status.scope===requestScope&&!status.loading?status.data:null;
  const types=useMemo(()=>[...new Set((graph?.nodes||[]).map(n=>n.type))].sort(),[graph]);
  const states=useMemo(()=>[...new Set((graph?.nodes||[]).map(n=>normalizeGraphState(graphState(n.raw))).filter(Boolean))].sort(),[graph]);
  const risks=useMemo(()=>[...new Set((graph?.nodes||[]).map(n=>graphText(n.raw.risk)).filter(Boolean))].sort(),[graph]);
  const relationships=useMemo(()=>[...new Set((graph?.edges||[]).map(e=>e.label))].sort(),[graph]);
  const cycles=useMemo(()=>[...new Set(['2026','2028','2030',...(graph?.nodes||[]).map(n=>graphCycle(n.raw)).filter(value=>/^\d{4}$/.test(value)&&Number(value)>=1900&&Number(value)<=2200&&Number(value)%2===0)])].sort(),[graph]);
  const graphFilters=useMemo(()=>({state:scope,type:filters.type,risk:filters.risk,relationship,cycle}),[scope,filters.type,filters.risk,relationship,cycle]);
  const entityMatches=useMemo(()=>searchableGraphNodes((graph?.nodes||[]).filter(n=>graphNodeMatches(n,graphFilters)),filters.q||''),[graph,graphFilters,filters.q]);
  const recordChoices=graphPage(entityMatches,recordPage,20);
  useEffect(()=>setRecordPage(0),[graph,filters.q,filters.type,filters.risk,scope,cycle]);
  const selected=entityMatches.find(n=>n.id===focusId)||entityMatches[0]||null;
  const selectedId=selected?.id||'';
  const overview=selected?recordOverview(graph,selectedId,graphFilters):null;
  const unavailable=(graph?.sources||[]).filter(source=>source.status==='unavailable');
  const warnings=graph?Object.entries(graph.issues).filter(([,count])=>count>0):[];
  function clearFilters(){setFilters({...filters,q:'',state:'',type:'',risk:''});setRelationship('');setCycle('');}
  function focusRecord(id){setFocusId(id);const record=graph?.nodes.find(n=>n.id===id);if(record&&!searchableGraphNodes([record],filters.q||'').length)setFilters({...filters,q:''});}
  function resetView(){setFocusId(entityMatches[0]?.id||graph?.nodes[0]?.id||'');setResetToken(n=>n+1);}
  const warningLabels={missingNodes:'node records without usable IDs',ambiguousNodes:'node records with conflicting IDs',repeatedNodes:'identical repeated node records',danglingEdges:'connections with missing or ambiguous endpoints'};
  return <PageShell eyebrow="Political Intelligence" title="Political Intelligence" description="Understand the people, organizations and activity connected to your firm. Start with a record, review what is known, then follow its connections.">
    <div className="pg-page">
      <nav className="pg-section-nav" aria-label="Political intelligence sections"><a href="#pi-start">Find a record</a><a href="#pi-overview">Understand the record</a><a href="#pi-connections">Review connections</a><a href="#pi-coverage">Data availability</a></nav>
      <div id="pi-start" className="pg-anchor">
      <SectionCard title="1. Find a record" subtitle="Search your available records, narrow by state or cycle, then select the person, organization or activity you want to understand.">
        <div className="pg-controls"><label>Search records<input value={filters.q||''} onChange={e=>setFilters({...filters,q:e.target.value})} placeholder="Name, record ID or keyword" type="search"/></label>
<label>State<select value={scope} onChange={e=>setFilters({...filters,state:e.target.value})}><option value="">All available states</option>{scope&&!states.includes(scope)&&<option value={scope}>{GRAPH_STATES[scope]||scope}</option>}{states.map(state=><option key={state} value={state}>{GRAPH_STATES[state]||state}</option>)}</select></label>
<label>Election cycle<select value={cycle} onChange={e=>setCycle(e.target.value)}><option value="">All cycles, including undated records</option>{cycle&&!cycles.includes(cycle)&&<option value={cycle}>{cycle} (no loaded matches)</option>}{cycles.map(value=><option key={value} value={value}>{value}</option>)}</select></label></div>
        <div className="pg-record-chooser"><label>Select a record<select value={selectedId} onChange={e=>setFocusId(e.target.value)} disabled={!entityMatches.length}><option value="" disabled>{entityMatches.length} matching records</option>{selected&&!recordChoices.items.some(n=>n.id===selectedId)&&<option value={selectedId}>{selected.label} · {typeLabel(selected.type)} (selected)</option>}{recordChoices.items.map(n=><option value={n.id} key={n.id}>{n.label} · {typeLabel(n.type)}</option>)}</select></label></div>
        {entityMatches.length>0&&<nav className="pge-tools" aria-label="Record chooser pages" style={{marginTop:10}}><button type="button" disabled={recordChoices.index===0} onClick={()=>setRecordPage(recordChoices.index-1)}>Previous records</button><span role="status">Choices {recordChoices.index*20+1}–{Math.min(recordChoices.total,(recordChoices.index+1)*20)} of {recordChoices.total} · Page {recordChoices.index+1} of {recordChoices.pages}</span><button type="button" disabled={recordChoices.index===recordChoices.pages-1} onClick={()=>setRecordPage(recordChoices.index+1)}>Next records</button></nav>}
        <p className="pge-muted">Search covers every record returned in this snapshot, including records on other chooser pages. Each page offers 20 choices; your selected record stays available. Source sampling limits still apply.</p>
        <details className="pg-advanced"><summary>More filters: record type, status and relationship</summary><div className="pg-controls"><label>Record type<select value={filters.type||''} onChange={e=>setFilters({...filters,type:e.target.value})}><option value="">All entity types</option>{filters.type&&!types.includes(filters.type)&&<option value={filters.type}>{typeLabel(filters.type)} (no loaded matches)</option>}{types.map(type=><option key={type} value={type}>{typeLabel(type)}</option>)}</select></label>
<label>Status or risk label<select value={filters.risk||''} onChange={e=>setFilters({...filters,risk:e.target.value})}><option value="">All supplied labels</option>{filters.risk&&!risks.includes(filters.risk)&&<option value={filters.risk}>{filters.risk} (no loaded matches)</option>}{risks.map(risk=><option key={risk} value={risk}>{graphLabel(risk)}</option>)}</select></label>
<label>Connection type<select value={relationship} onChange={e=>setRelationship(e.target.value)}><option value="">All recorded connections</option>{relationship&&!relationships.includes(relationship)&&<option value={relationship}>{relationship} (no loaded matches)</option>}{relationships.map(value=><option key={value} value={value}>{value}</option>)}</select></label></div><p className="pge-muted">Labels come from the saved records. A status such as Active or Generated is not a risk assessment. The relationship filter narrows connections, not search results.</p></details>
        <div className="pge-tools" style={{marginTop:14}}><button type="button" onClick={clearFilters}>Clear filters</button><button type="button" onClick={resetView} disabled={!graph?.nodes.length}>Reset view</button><button type="button" onClick={load} disabled={status.loading}>Refresh records</button></div>
        {cycle&&<p className="pge-muted">Cycle {cycle}: only records explicitly tagged with this cycle are included. Undated records are excluded. Selecting a year does not import new information.</p>}
      </SectionCard></div>
      {status.scope!==requestScope||status.loading?<p role="status">Loading your political intelligence records…</p>:status.error?<div role="alert" className="pg-notice">{status.error} <button type="button" onClick={load}>Retry</button></div>:graph&&<>
{graph.illustrative&&<p role="alert" className="pg-notice">These records are identified by the source as demonstration data.</p>}
        <div id="pi-overview" className="pg-anchor"><SectionCard title="2. Understand the selected record" subtitle="A summary of saved information, with no inferred relationships or missing values filled in.">
          {selected&&overview?<><div className="pg-record-heading"><span className="pg-type-badge">{typeLabel(selected.type)}</span><h2>{selected.label}</h2></div><p className="pg-lead">{overview.description}</p>
          <dl className="pg-facts">{readableGraphFacts(selected.raw).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <div className="pg-summary-grid"><div><strong>{overview.neighbors}</strong><span>connected records match the connection filters</span></div><div><strong>{overview.relationships}</strong><span>saved relationship records match the filters</span></div></div>
          <p className="pge-muted">{overview.guidance}</p><a className="pg-primary-link" href="#pi-connections">Review the connections and supporting records ↓</a>
          </>:<p role="status">{graph.nodes.length?'No records match your search and filters. Clear filters or try a different name.':'No records are available in this response. Try another cycle or refresh records.'}</p>}
        </SectionCard></div>
        {!graph.nodes.length?<p role="status">No graph entities were returned for this scope. Select another recorded cycle or clear filters.</p>:<>

          <div id="pi-connections" className="pg-anchor"><SectionCard title="3. Review connections and evidence" subtitle="Start with the list. Select a record to read its details, or a relationship to see the saved connection. Switch to the map for a visual overview.">
            {selected?<PoliticalNetworkExplorer graph={graph} focusId={selectedId} onFocus={focusRecord} filters={graphFilters} resetToken={resetToken}/>:<p>Choose a matching record above to review its connections.</p>}
          </SectionCard></div>
        </>}
        <div id="pi-coverage" className="pg-anchor pg-coverage"><h3>Data availability</h3>
        {unavailable.length>0&&<p role="alert" className="pg-notice">Some sources are unavailable: {unavailable.map(s=>s.source).join(', ')}. This view may be incomplete. Unavailable does not mean no records exist.</p>}
        {(graph.sources||[]).some(source=>source.source==='public_fec_vendor_research'&&source.status==='available')&&<p className="pge-muted">Public FEC vendor research is included separately from your firm’s vendor relationships. It is a limited sample of saved payee records, not a complete directory, verified company list or spending total. Search a payee name or select “Public FEC vendor research” above.</p>}
        <p className="pge-muted">Last retrieved {new Date(status.fetchedAt).toLocaleString('en-US',{timeZone:'America/Chicago',dateStyle:'medium',timeStyle:'short'})} CT. This is the retrieval time, not the date every source was updated. Counts cover this response only.</p>
        <details><summary>Coverage counts and record-quality details</summary>
        <div className="pg-stats"><span><strong>{graph.nodes.length}</strong> available records</span><span><strong>{graph.edges.length}</strong> saved connections</span><span><strong>{entityMatches.length}</strong> matching records</span></div>
        <p className="pge-muted">Fetched {new Date(status.fetchedAt).toLocaleString('en-US',{timeZone:'America/Chicago',dateStyle:'medium',timeStyle:'short'})} CT. Counts describe this loaded response, not complete national coverage.</p>
        {cycle&&!graph.nodes.some(n=>n.type!=='firm'&&n.type!=='state'&&graphCycle(n.raw)===cycle)&&<p role="status" className="pg-notice">No saved records explicitly marked for cycle {cycle} were returned. Selecting a cycle does not import new data.</p>}

        {graph.coverage?.omitted_nodes>0&&<p className="pg-notice">The response safety limit omitted {graph.coverage.omitted_nodes} records. Those records cannot be searched here; narrow the cycle or review the source page.</p>}
        {graph.illustrative&&<p className="pg-notice">The response identifies these records as demonstration data.</p>}
        {warnings.length>0&&<p className="pg-notice">Some records could not be displayed: {warnings.map(([key,count])=>`${count} ${warningLabels[key]}`).join('; ')}. Conflicting identities and unresolved endpoints are excluded from the map; no records were changed.</p>}
        </details></div>
      </>}
    </div>
  </PageShell>;
}
