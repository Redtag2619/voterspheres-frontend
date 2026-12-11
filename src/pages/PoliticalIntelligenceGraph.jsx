import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {useWorkflowFilters} from '../context/WorkflowScopeContext.jsx';
import {api} from '../services/api';
import PageShell from '../components/ui/PageShell';
import SectionCard from '../components/ui/SectionCard';
import PoliticalNetworkExplorer from '../components/graphs/PoliticalNetworkExplorer.jsx';
import '../components/graphs/PoliticalNetworkExplorer.css';
import {normalizePoliticalGraph,graphNodeMatches,searchableGraphNodes,graphText,graphLabel,typeLabel,graphCycle,graphState,normalizeGraphState,GRAPH_STATES,graphLatestRequest} from '../lib/politicalGraphExplorer.js';

export default function PoliticalIntelligenceGraph() {
  const [filters,setFilters]=useWorkflowFilters({q:'',state:'',type:'',risk:''});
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
  const unavailable=(graph?.sources||[]).filter(source=>source.status==='unavailable');
  const warnings=graph?Object.entries(graph.issues).filter(([,count])=>count>0):[];
  function clearFilters(){setFilters({...filters,q:'',state:'',type:'',risk:''});setRelationship('');setCycle('');}
  function resetView(){setFocusId(entityMatches[0]?.id||graph?.nodes[0]?.id||'');setResetToken(n=>n+1);}
  const warningLabels={missingNodes:'node records without usable IDs',ambiguousNodes:'node records with conflicting IDs',repeatedNodes:'identical repeated node records',danglingEdges:'connections with missing or ambiguous endpoints'};
  return <PageShell eyebrow="Political Intelligence" title="Political Intelligence Graph" description="Find an entity, explore a few connections at a time, and inspect the records behind each relationship.">
    <div className="pg-page">
      <SectionCard title="Explore the political network" subtitle="Search locates entities in the loaded records. Filters narrow connected entities; they do not create new relationships.">
        <div className="pg-controls">
          <label>Find an entity<input value={filters.q||''} onChange={e=>setFilters({...filters,q:e.target.value})} placeholder="Name, record ID or keyword" type="search"/></label>
          <label>Choose an entity<select value={entityMatches.some(n=>n.id===focusId)?focusId:''} onChange={e=>setFocusId(e.target.value)} disabled={!entityMatches.length}><option value="" disabled>{entityMatches.length} matching loaded entities</option>{entityMatches.map(n=><option value={n.id} key={n.id}>{n.label} · {typeLabel(n.type)} · {n.id}</option>)}</select></label>
          <label>Geography<select value={scope} onChange={e=>setFilters({...filters,state:e.target.value})}><option value="">All loaded geography</option>{scope&&!states.includes(scope)&&<option value={scope}>{GRAPH_STATES[scope]||scope}</option>}{states.map(state=><option key={state} value={state}>{GRAPH_STATES[state]||state}</option>)}</select></label>
          <label>Connected entity type<select value={filters.type||''} onChange={e=>setFilters({...filters,type:e.target.value})}><option value="">All entity types</option>{filters.type&&!types.includes(filters.type)&&<option value={filters.type}>{typeLabel(filters.type)} (no loaded matches)</option>}{types.map(type=><option key={type} value={type}>{typeLabel(type)}</option>)}</select></label>
          <label>Recorded risk<select value={filters.risk||''} onChange={e=>setFilters({...filters,risk:e.target.value})}><option value="">All supplied risk labels</option>{filters.risk&&!risks.includes(filters.risk)&&<option value={filters.risk}>{filters.risk} (no loaded matches)</option>}{risks.map(risk=><option key={risk} value={risk}>{graphLabel(risk)}</option>)}</select></label>
          <label>Connection type<select value={relationship} onChange={e=>setRelationship(e.target.value)}><option value="">All recorded connections</option>{relationship&&!relationships.includes(relationship)&&<option value={relationship}>{relationship} (no loaded matches)</option>}{relationships.map(value=><option key={value} value={value}>{value}</option>)}</select></label>
          <label>Recorded cycle<select value={cycle} onChange={e=>setCycle(e.target.value)}><option value="">All recorded / unspecified cycles</option>{cycle&&!cycles.includes(cycle)&&<option value={cycle}>{cycle} (no loaded matches)</option>}{cycles.map(value=><option key={value} value={value}>{value}</option>)}</select></label>
        </div>
        <div className="pge-tools" style={{marginTop:14}}><button type="button" onClick={clearFilters}>Clear filters</button><button type="button" onClick={resetView} disabled={!graph?.nodes.length}>Reset focus</button><button type="button" onClick={load} disabled={status.loading}>Refresh records</button></div>
        <p className="pge-muted">Click an entity name for details. Choose “Explore this entity’s connections” to move the focus. Select a connection label for its source, target and supplied fields. Search changes the entity chooser; it does not hide connections by keyword.</p>
        {cycle&&<p className="pge-muted">Showing saved records explicitly marked for cycle {cycle}. Undated records are excluded. State groups describe the recorded geography of those records; the firm focus remains context.</p>}
      </SectionCard>
      {status.scope!==requestScope||status.loading?<p role="status">Loading graph records…</p>:status.error?<div role="alert" className="pg-notice">{status.error} <button type="button" onClick={load}>Retry</button></div>:graph&&<>
        <div className="pg-stats" role="status"><span><strong>{graph.nodes.length}</strong> usable loaded entities</span><span><strong>{graph.edges.length}</strong> loaded connection records</span><span><strong>{entityMatches.length}</strong> entities match the search and entity filters</span></div>
        <p className="pge-muted">Fetched {new Date(status.fetchedAt).toLocaleString('en-US',{timeZone:'America/Chicago',dateStyle:'medium',timeStyle:'short'})} CT. Counts describe this loaded response, not complete national coverage.</p>
        {cycle&&!graph.nodes.some(n=>n.type!=='firm'&&n.type!=='state'&&graphCycle(n.raw)===cycle)&&<p role="status" className="pg-notice">No saved records explicitly marked for cycle {cycle} were returned. Selecting a cycle does not import new data.</p>}
        {unavailable.length>0&&<p role="alert" className="pg-notice">Some backend sources could not be read: {unavailable.map(s=>s.source).join(', ')}. Their records are unavailable, not confirmed empty. Other saved records remain visible.</p>}
        {graph.coverage?.omitted_nodes>0&&<p className="pg-notice">This response omits {graph.coverage.omitted_nodes} entities because of its display limit.</p>}
        {graph.illustrative&&<p className="pg-notice">The response identifies these records as demonstration data.</p>}
        {warnings.length>0&&<p className="pg-notice">Display integrity notices: {warnings.map(([key,count])=>`${count} ${warningLabels[key]}`).join('; ')}. Conflicting identities and unresolved endpoints are excluded from the map; no records were changed.</p>}
        {!graph.nodes.length?<p role="status">No graph entities were returned for this scope. Select another recorded cycle or clear filters.</p>:<>
          {!entityMatches.length&&<p className="pg-notice">No entities match this search and the entity filters. The current focus is retained for context; clear filters or revise the search.</p>}
          <SectionCard title="Political network map" subtitle="One focus entity and up to four connected entities per map page. Full names wrap inside their cards; list view shows the same recorded relationships.">
            <PoliticalNetworkExplorer graph={graph} focusId={focusId} onFocus={setFocusId} filters={graphFilters} resetToken={resetToken}/>
          </SectionCard>
        </>}
      </>}
    </div>
  </PageShell>;
}
