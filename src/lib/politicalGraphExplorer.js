export const GRAPH_STATES={"AL":"Alabama","AK":"Alaska","AZ":"Arizona","AR":"Arkansas","CA":"California","CO":"Colorado","CT":"Connecticut","DE":"Delaware","DC":"District of Columbia","FL":"Florida","GA":"Georgia","HI":"Hawaii","ID":"Idaho","IL":"Illinois","IN":"Indiana","IA":"Iowa","KS":"Kansas","KY":"Kentucky","LA":"Louisiana","ME":"Maine","MD":"Maryland","MA":"Massachusetts","MI":"Michigan","MN":"Minnesota","MS":"Mississippi","MO":"Missouri","MT":"Montana","NE":"Nebraska","NV":"Nevada","NH":"New Hampshire","NJ":"New Jersey","NM":"New Mexico","NY":"New York","NC":"North Carolina","ND":"North Dakota","OH":"Ohio","OK":"Oklahoma","OR":"Oregon","PA":"Pennsylvania","RI":"Rhode Island","SC":"South Carolina","SD":"South Dakota","TN":"Tennessee","TX":"Texas","UT":"Utah","VT":"Vermont","VA":"Virginia","WA":"Washington","WV":"West Virginia","WI":"Wisconsin","WY":"Wyoming"};
export function normalizeGraphState(value){const text=graphText(value).trim();return Object.keys(GRAPH_STATES).find(code=>code.toLowerCase()===text.toLowerCase()||GRAPH_STATES[code].toLowerCase()===text.toLowerCase())||text;}
export const ENTITY_TYPES={firm:'Firm',workspace:'Campaign workspace',signal:'Intelligence signal',client:'Client',project:'Project',vendor:'Vendor',report:'Report',contact:'Contact',task:'Task',state:'State',county:'County',coalition:'Coalition',donor:'Donor',candidate:'Candidate',committee:'Committee',consultant:'Consultant',race:'Race',operation:'Operation',organization:'Organization'};
export const TYPE_STYLES={candidate:{color:'#fda4af',shape:'circle',mark:'CA'},committee:{color:'#c4b5fd',shape:'square',mark:'CM'},donor:{color:'#fde047',shape:'diamond',mark:'DO'},vendor:{color:'#5eead4',shape:'square',mark:'VE'},consultant:{color:'#fdba74',shape:'diamond',mark:'CO'},workspace:{color:'#86efac',shape:'square',mark:'WS'},firm:{color:'#93c5fd',shape:'circle',mark:'FI'},signal:{color:'#fca5a5',shape:'diamond',mark:'SI'}};
export const graphTypeStyle=type=>TYPE_STYLES[type]||{color:'#cbd5e1',shape:'circle',mark:(String(type||'?').slice(0,2)||'?').toUpperCase()};
export const graphText=value=>typeof value==='string'?value:typeof value==='number'||typeof value==='boolean'?String(value):'';
export const graphLabel=value=>String(value||'Not supplied').replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
export const typeLabel=type=>ENTITY_TYPES[type]||graphLabel(type||'Other entity');
export function graphId(value) {
  if(value&&typeof value==='object')return graphId(value.id??value.node_id??value.key);
  if(typeof value==='string')return value.trim();
  return typeof value==='number'&&Number.isSafeInteger(value)?String(value):'';
}
export const sourceId=edge=>graphId(edge?.source??edge?.source_id??edge?.from??edge?.from_id??edge?.start??edge?.start_id);
export const targetId=edge=>graphId(edge?.target??edge?.target_id??edge?.to??edge?.to_id??edge?.end??edge?.end_id);
export const relationLabel=edge=>graphText(edge?.relationship_type??edge?.relationship??edge?.type??edge?.label)||'Recorded connection';
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value;}
export function normalizePoliticalGraph(result) {
  if(!result||!Array.isArray(result.nodes)||!Array.isArray(result.edges))throw Error('The graph response is missing its node or relationship list. Please retry.');
  const groups=new Map();let missingNodes=0,ambiguousNodes=0,repeatedNodes=0;
  for(const raw of result.nodes){if(!raw||typeof raw!=='object'||Array.isArray(raw)){missingNodes++;continue;}const id=graphId(raw);if(!id){missingNodes++;continue;}const group=groups.get(id)||[];group.push(raw);groups.set(id,group);}
  const nodes=[];
  for(const [id,group] of groups){if(new Set(group.map(r=>JSON.stringify(canonical(r)))).size>1){ambiguousNodes+=group.length;continue;}repeatedNodes+=group.length-1;const raw=group[0];nodes.push({id,label:graphText(raw.label??raw.name??raw.title)||id,type:graphText(raw.type).toLowerCase()||'other',raw});}
  const ids=new Set(nodes.map(n=>n.id));let danglingEdges=0;
  const edges=[];
  result.edges.forEach((raw,i)=>{if(!raw||typeof raw!=='object'||Array.isArray(raw)){danglingEdges++;return;}const source=sourceId(raw),target=targetId(raw);if(!ids.has(source)||!ids.has(target)){danglingEdges++;return;}edges.push({key:`connection-${i}`,source,target,label:relationLabel(raw),raw});});
  return {nodes,edges,sources:Array.isArray(result.sources)?result.sources:[],coverage:result.coverage||null,issues:{missingNodes,ambiguousNodes,repeatedNodes,danglingEdges},illustrative:result.demo===true||result.mode==='demo',receivedNodes:result.nodes.length,receivedEdges:result.edges.length};
}
export function graphCycle(raw) {return graphText(raw?.cycle??raw?.meta?.cycle??raw?.metadata?.cycle).trim();}
export function graphState(raw) {return graphText(raw?.state_code??raw?.state??raw?.meta?.state_code??raw?.meta?.state??raw?.metadata?.state_code??raw?.metadata?.state).trim();}
export function graphNodeMatches(node,filters={}) {
  const raw=node.raw;
  return (!filters.state||normalizeGraphState(graphState(raw)).toLowerCase()===normalizeGraphState(filters.state).toLowerCase()||graphText(raw.state).toLowerCase()===String(filters.state).toLowerCase())&&
    (!filters.type||node.type===filters.type)&&(!filters.risk||graphText(raw.risk)===filters.risk)&&(!filters.cycle||graphCycle(raw)===filters.cycle||(node.type==='state'&&Array.isArray(raw.meta?.recorded_cycles)&&raw.meta.recorded_cycles.includes(filters.cycle)));
}
export function searchableGraphNodes(nodes,q='') {const text=q.trim().toLowerCase();return text?nodes.filter(n=>[n.id,n.label,n.type,JSON.stringify(n.raw)].join(' ').toLowerCase().includes(text)):nodes;}
export function graphNeighborhood(graph,focusId,filters={}) {
  const focus=graph.nodes.find(n=>n.id===focusId)||null;
  if(!focus)return {focus:null,neighbors:[],edges:[],selfEdges:[],filteredOut:0};
  const byId=new Map(graph.nodes.map(n=>[n.id,n]));const all=new Map();const selfEdges=[];
  for(const edge of graph.edges){if(edge.source!==focusId&&edge.target!==focusId)continue;
    if(filters.relationship&&edge.label!==filters.relationship)continue;
    // A selected cycle requires a recorded node cycle; conflicting edge cycles are excluded.
    if(filters.cycle&&graphCycle(edge.raw)&&graphCycle(edge.raw)!==filters.cycle)continue;
    const other=edge.source===focusId?edge.target:edge.source;
    if(other===focusId){if(graphNodeMatches(focus,filters))selfEdges.push(edge);continue;}
    if(!all.has(other))all.set(other,{node:byId.get(other),edges:[]});all.get(other).edges.push(edge);
  }
  const neighbors=[...all.values()].filter(r=>graphNodeMatches(r.node,filters)).sort((a,b)=>a.node.label.localeCompare(b.node.label)||a.node.id.localeCompare(b.node.id));
  return {focus,neighbors,edges:neighbors.flatMap(r=>r.edges),selfEdges,filteredOut:all.size-neighbors.length};
}
export function graphPage(rows,page=0,size=4) {const pages=Math.max(1,Math.ceil(rows.length/size)),index=Math.max(0,Math.min(pages-1,page));return {items:rows.slice(index*size,(index+1)*size),index,pages,total:rows.length};}
export function graphSafeUrl(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function graphSourceLinks(raw={}) {
  const links=[];const seen=new Set();const meta=raw.meta&&typeof raw.meta==='object'?raw.meta:raw.metadata&&typeof raw.metadata==='object'?raw.metadata:{};
  for(const [label,value] of [['Source',raw.source_url],['Source',raw.url],['Website',raw.website],['Source',meta.source_url],['Source',meta.url]]){const url=graphSafeUrl(value);if(url&&!seen.has(url)){seen.add(url);links.push({label,url});}}
  const rawImage=raw.image_number??meta.image_number;const image=typeof rawImage==='string'?rawImage:typeof rawImage==='number'&&Number.isSafeInteger(rawImage)?String(rawImage):'';if(/^\d{10,30}$/.test(image))links.push({label:'FEC filing image',url:`https://docquery.fec.gov/cgi-bin/fecimg/?${image}`});return links;
}
export function graphLatestRequest(){let epoch=0;return {cancel(){epoch++;},async run(fetcher,success,failure){const n=++epoch;try{const data=await fetcher();if(n===epoch)success(data);}catch(error){if(n===epoch)failure(error);}}};}
