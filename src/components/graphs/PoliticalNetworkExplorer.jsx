import SavedReportDetails from '../reports/SavedReportDetails.jsx';
import {readableGraphFacts} from '../../lib/politicalIntelligencePresentation.js';
import {useEffect,useMemo,useRef,useState} from 'react';
import {graphNeighborhood,graphPage,graphTypeStyle,graphText,typeLabel,graphLabel,graphSourceLinks} from '../../lib/politicalGraphExplorer.js';

function TypeMark({type}) {const s=graphTypeStyle(type);return <span className={`pge-mark pge-${s.shape}`} style={{'--type-color':s.color}} aria-hidden="true"><span>{s.mark}</span></span>;}
function RecordSources({raw}) {const links=graphSourceLinks(raw);return links.length?<div className="pge-tools">{links.map(({label,url})=><a key={url} href={url} target="_blank" rel="noopener noreferrer">{label}</a>)}</div>:<p className="pge-muted">No external source link supplied.</p>;}
function RecordedFields({raw}) {return <dl className="pge-fields">{Object.entries(raw||{}).filter(([key])=>!['meta','metadata'].includes(key)).map(([key,value])=><div key={key}><dt>{graphLabel(key)}</dt><dd>{value===null||value===undefined?'Not supplied':typeof value==='object'?JSON.stringify(value,null,2):String(value)}</dd></div>)}</dl>;}
const preferredMode=()=>'list';
export default function PoliticalNetworkExplorer({graph,focusId,onFocus,filters,resetToken=0}) {
  const [detailPage,setDetailPage]=useState(0);
  const [page,setPage]=useState(0),[mode,setMode]=useState(preferredMode),[zoom,setZoom]=useState(1),[selection,setSelection]=useState({kind:'node',id:focusId}),[history,setHistory]=useState([]);
  const [geometry,setGeometry]=useState({width:1,height:1,paths:[]});
  const area=useRef(null),inspector=useRef(null),viewport=useRef(null),previousFocus=useRef(focusId),historyNavigation=useRef(false);
  useEffect(()=>{if(previousFocus.current!==focusId){if(!historyNavigation.current)setHistory(items=>[...items,previousFocus.current].filter(Boolean).slice(-30));previousFocus.current=focusId;historyNavigation.current=false;}},[focusId]);
  const neighborhood=useMemo(()=>graphNeighborhood(graph,focusId,filters),[graph,focusId,filters]);
  const shown=useMemo(()=>graphPage(neighborhood.neighbors,page,mode==='map'?4:12),[neighborhood,page,mode]);
  useEffect(()=>{setPage(0);setSelection({kind:'node',id:focusId});},[focusId,graph,filters]);
  useEffect(()=>{setZoom(1);setPage(0);setHistory([]);setMode(preferredMode());setSelection({kind:'node',id:focusId});},[resetToken]);
  useEffect(()=>{
    if(mode!=='map'||!area.current)return;
    const host=area.current;let frame;
    function measure(){const box=host.getBoundingClientRect(),root=host.querySelector('[data-map-focus]');if(!root)return;const origin=root.getBoundingClientRect();const paths=[...host.querySelectorAll('[data-map-neighbor]')].map(node=>{const b=node.getBoundingClientRect(),x1=origin.right-box.left,y1=origin.top+origin.height/2-box.top,x2=b.left-box.left,y2=b.top+b.height/2-box.top;return {id:node.dataset.mapNeighbor,d:`M ${x1} ${y1} C ${x1+(x2-x1)/2} ${y1}, ${x1+(x2-x1)/2} ${y2}, ${x2} ${y2}`};});const next={width:host.scrollWidth,height:host.scrollHeight,paths};setGeometry(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);}
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(schedule):null;
    observer?.observe(host);host.querySelectorAll('[data-map-focus],[data-map-neighbor]').forEach(n=>observer?.observe(n));window.addEventListener('resize',schedule);schedule();
    return()=>{observer?.disconnect();window.removeEventListener('resize',schedule);cancelAnimationFrame(frame);};
  },[shown,mode,zoom]);
  const inspectedNode=selection.kind==='node'?graph.nodes.find(n=>n.id===selection.id):null;
  const inspectedEdge=selection.kind==='edge'?graph.edges.find(e=>e.key===selection.id):null;
  const detailEdges=useMemo(()=>inspectedNode?graph.edges.filter(e=>e.source===inspectedNode.id||e.target===inspectedNode.id):[],[graph,inspectedNode]);
  const detailShown=graphPage(detailEdges,detailPage,8);
  useEffect(()=>setDetailPage(0),[selection.kind,selection.id,graph]);
  const byId=useMemo(()=>new Map(graph.nodes.map(n=>[n.id,n])),[graph]);
  function inspect(kind,id){setSelection({kind,id});requestAnimationFrame(()=>{inspector.current?.scrollIntoView?.({behavior:'smooth',block:'nearest'});inspector.current?.focus({preventScroll:true});});}
  function explore(id){if(id!==focusId)onFocus(id);}
  function back(){const next=history.filter(id=>byId.has(id));if(!next.length)return;historyNavigation.current=true;onFocus(next.at(-1));setHistory(next.slice(0,-1));}
  function reset(){setZoom(1);setPage(0);setHistory([]);setSelection({kind:'node',id:focusId});}
  function ConnectionButtons({item}) {return <div className="pge-connection-list">{item.edges.map(edge=><button type="button" key={edge.key} onClick={()=>inspect('edge',edge.key)} aria-pressed={selection.kind==='edge'&&selection.id===edge.key}><span>{byId.get(edge.source)?.label||'Selected record'} → {byId.get(edge.target)?.label||'Connected record'}</span>{graphLabel(edge.label)}</button>)}</div>;}
  function Neighbor({item}) {const n=item.node;return <article className={`pge-entity ${selection.kind==='node'&&selection.id===n.id?'is-selected':''}`} data-map-neighbor={n.id}>
    <button type="button" className="pge-node-button" onClick={()=>inspect('node',n.id)} aria-pressed={selection.kind==='node'&&selection.id===n.id}><TypeMark type={n.type}/><span><strong>{n.label}</strong><small>{typeLabel(n.type)}{graphText(n.raw.state)?` · ${graphText(n.raw.state)}`:''}</small></span></button>
    <ConnectionButtons item={item}/><button type="button" className="pge-text-button" onClick={()=>explore(n.id)}>View this record’s connections</button>
  </article>;}
  if(!neighborhood.focus)return <p role="status">Choose an entity to explore its recorded connections.</p>;
  const focus=neighborhood.focus;
  return <div className="pge">
    <div className="pge-tools"><button type="button" onClick={back} title="Back one entity" disabled={!history.some(id=>byId.has(id))}>Back to previous record</button><button type="button" onClick={reset}>Reset view</button><div role="group" aria-label="Graph display"><button type="button" aria-pressed={mode==='map'} onClick={()=>{setMode('map');setPage(0);}}>Map view</button><button type="button" aria-pressed={mode==='list'} onClick={()=>{setMode('list');setPage(0);}}>List view</button></div>{mode==='map'&&<div role="group" aria-label="Graph zoom"><button type="button" onClick={()=>setZoom(v=>Math.max(1,v-.25))} disabled={zoom<=1} aria-label="Zoom out">−</button><span>{Math.round(zoom*100)}%</span><button type="button" onClick={()=>setZoom(v=>Math.min(1.5,v+.25))} disabled={zoom>=1.5} aria-label="Zoom in">+</button></div>}</div>
    <p className="pge-muted" role="status">Selected record: <strong>{focus.label}</strong>. {neighborhood.neighbors.length} connected entities and {neighborhood.edges.length} connection records match the filters{neighborhood.filteredOut?`; ${neighborhood.filteredOut} connected entities hidden by filters`:''}. The focus stays visible for context.</p>
    <div className="pge-layout">
      <div className="pge-main">
        <div ref={viewport} className="pge-scroll" tabIndex={0} role="region" aria-label="Relationship map; scroll horizontally when zoomed">
          {mode==='map'?<div ref={area} className="pge-map" style={{'--map-scale':zoom}}>
            <svg className="pge-lines" viewBox={`0 0 ${geometry.width} ${geometry.height}`} width="100%" height="100%" aria-hidden="true">{geometry.paths.map(path=><g key={path.id}><path d={path.d} className="pge-line"/><path d={path.d} className="pge-line-hit" onClick={()=>{const item=shown.items.find(i=>i.node.id===path.id);if(item?.edges[0])inspect('edge',item.edges[0].key);}}/></g>)}</svg>
            <div className="pge-root" style={{gridRow:`1 / span ${Math.max(1,shown.items.length)}`}}><div className="pge-focus-card" data-map-focus><p className="pge-kicker">Focus entity</p><button type="button" className="pge-node-button" onClick={()=>inspect('node',focus.id)} aria-pressed={selection.kind==='node'&&selection.id===focus.id}><TypeMark type={focus.type}/><span><strong>{focus.label}</strong><small>{typeLabel(focus.type)}</small></span></button><p className="pge-muted">Select a connection label to read its recorded details.</p>{neighborhood.selfEdges.map(e=><button type="button" key={e.key} className="pge-text-button" onClick={()=>inspect('edge',e.key)}>Self-reference: {e.label}</button>)}</div></div>
            {shown.items.map((item,i)=><div className="pge-neighbor-position" style={{gridRow:i+1}} key={item.node.id}><Neighbor item={item}/></div>)}
          </div>:<div className="pge-list"><button type="button" onClick={()=>inspect('node',focus.id)}>Inspect focus: {focus.label}</button>{shown.items.map(item=><Neighbor key={item.node.id} item={item}/>)}{neighborhood.selfEdges.map(e=><button type="button" key={e.key} onClick={()=>inspect('edge',e.key)}>Self-reference: {e.label}</button>)}</div>}
        </div>
        {!neighborhood.neighbors.length&&<p className="pge-empty">No connected entities match these filters in the loaded records. Clear filters or choose another entity.</p>}
        {neighborhood.neighbors.length>0&&<nav className="pge-tools" aria-label="Connected entity pages"><button type="button" disabled={shown.index===0} onClick={()=>setPage(shown.index-1)}>Previous</button><span>Entities {shown.index*(mode==='map'?4:12)+1}–{Math.min(shown.total,(shown.index+1)*(mode==='map'?4:12))} of {shown.total} · Page {shown.index+1} of {shown.pages}</span><button type="button" disabled={shown.index===shown.pages-1} onClick={()=>setPage(shown.index+1)}>Next</button></nav>}
        <p className="pge-muted">Lines group the recorded connections between two entities. Buttons list each relationship separately and preserve its source → target order. A line does not establish a verified relationship.</p>
      </div>
      <aside className="pge-inspector" ref={inspector} tabIndex={-1} aria-label="Selected record details">
        <button type="button" onClick={()=>viewport.current?.focus()}>Return to connections</button>
        <h3>{inspectedEdge?'Connection details':'Record details'}</h3>
        {inspectedNode?<><h4>{inspectedNode.label}</h4><p>{typeLabel(inspectedNode.type)}</p><dl className="pge-fields">{readableGraphFacts(inspectedNode.raw).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className="pge-muted">Status and risk labels are shown as supplied. Active, Stable or Generated alone is not a verified political-risk assessment.</p>{inspectedNode.id!==focusId&&<button type="button" onClick={()=>explore(inspectedNode.id)}>Make this the focus</button>}<RecordSources raw={inspectedNode.raw}/>{inspectedNode.type==='report'&&<SavedReportDetails key={inspectedNode.id} node={inspectedNode}/>}{inspectedNode.type!=='report'&&<><h4>What the record says</h4><p>{graphText(inspectedNode.raw.meta?.summary??inspectedNode.raw.metadata?.summary??inspectedNode.raw.summary)||'No narrative summary was supplied. Review the saved fields below.'}</p>{!Object.keys(inspectedNode.raw.meta??inspectedNode.raw.metadata??{}).length&&<p>No additional saved details were supplied for this entity.</p>}</>}<h4>Loaded connections</h4><p className="pge-muted">These are relationships in this response. Selecting an entity inspects its saved information; it does not import new records.</p>{detailEdges.length?<><ul className="pge-detail-connections">{detailShown.items.map(e=>{const other=e.source===inspectedNode.id?e.target:e.source;return <li key={e.key}><button type="button" onClick={()=>inspect('node',other)}>{byId.get(other)?.label||other}</button> · <button type="button" onClick={()=>inspect('edge',e.key)}>{e.label}</button></li>;})}</ul>{detailShown.pages>1&&<nav className="pge-tools" aria-label="Selected record connection pages"><button type="button" disabled={detailShown.index===0} onClick={()=>setDetailPage(detailShown.index-1)}>Previous connections</button><span role="status">{detailShown.index*8+1}–{Math.min(detailShown.total,(detailShown.index+1)*8)} of {detailShown.total}</span><button type="button" disabled={detailShown.index===detailShown.pages-1} onClick={()=>setDetailPage(detailShown.index+1)}>Next connections</button></nav>}</>:<p>No connections for this entity were included in this response.</p>}<details><summary>All saved fields and record ID</summary><RecordedFields raw={inspectedNode.raw}/><RecordedFields raw={inspectedNode.raw.meta??inspectedNode.raw.metadata??{}}/></details></>:inspectedEdge?<><h4>{inspectedEdge.label}</h4><p><strong>From:</strong> {byId.get(inspectedEdge.source)?.label}<br/><strong>To:</strong> {byId.get(inspectedEdge.target)?.label}</p><p className="pge-muted">Direction is the stored source/target order. Its meaning depends on the supplied relationship type.</p><p>The saved relationship is “{graphLabel(inspectedEdge.label)}”. Review its fields and source before drawing a conclusion.</p><RecordSources raw={inspectedEdge.raw}/><details><summary>Saved connection fields</summary><RecordedFields raw={inspectedEdge.raw}/></details>{(inspectedEdge.raw.meta||inspectedEdge.raw.metadata)&&<details><summary>Recorded connection metadata</summary><pre>{JSON.stringify(inspectedEdge.raw.meta??inspectedEdge.raw.metadata,null,2)}</pre></details>}</>:<p>Select an entity or connection.</p>}
        <p className="pge-muted">Details are shown as supplied. Missing fields are not estimated, and this view does not independently verify identities, payments or risk scores.</p>
      </aside>
    </div>
    <details className="pge-legend"><summary>Entity colors and shapes</summary><div className="pge-tools">{[...new Set(graph.nodes.map(n=>n.type))].sort().map(type=><span key={type}><TypeMark type={type}/>{typeLabel(type)}</span>)}</div><p className="pge-muted">Type names and letter markers accompany color and shape. Color indicates entity type, not risk.</p></details>
  </div>;
}
