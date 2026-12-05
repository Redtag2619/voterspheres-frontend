import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {candidateCycleFilters, candidateFilterHref} from '../src/lib/candidateCycleFilters.js';
import {resolveScope, scopeIdentity} from '../src/lib/workflowScope.js';

const location = {pathname:'/candidates',search:'?workflow=1&cycle=2026&state=VA&office=Senate&party=DEM&candidate_id=S6VA00093&workspace_id=7&q=Warner&candidate=Warner&context=battleground&other=keep',hash:'#candidate-queue'};
const scope = resolveScope(location.search);
const initial = candidateCycleFilters(scope, location.search, '2026');
function move(next) { return new URL(candidateFilterHref(location, scope, initial, {...initial,...next},7),'https://example.test'); }

test('2028 and 2030 selections survive URL resolution and refresh without reverting to 2026',()=>{
  for(const cycle of ['2028','2030']) {
    const url=move({cycle});
    const resolved=resolveScope(url.search,{cycle:'2026'});
    assert.equal(resolved.cycle,cycle);
    assert.equal(candidateCycleFilters(resolved,url.search,'2026').cycle,cycle);
    assert.equal(url.hash,'#candidate-queue');
  }
});
test('cycle changes clear previous candidate context and preserve workspace, filters and unrelated query',()=>{
  const url=move({cycle:'2028'});
  assert.equal(url.searchParams.get('workspace_id'),'7');
  assert.equal(url.searchParams.get('state'),'VA');
  assert.equal(url.searchParams.get('q'),'Warner');
  assert.equal(url.searchParams.get('other'),'keep');
  assert.equal(url.searchParams.get('candidate_id'),'');
  assert.equal(url.searchParams.has('candidate'),false);
  assert.equal(url.searchParams.has('context'),false);
});
test('search and reset use one URL while reset preserves the selected cycle',()=>{
  const url=move({q:'New candidate'});
  assert.equal(url.searchParams.get('q'),'New candidate');
  assert.equal(url.searchParams.get('candidate_id'),'S6VA00093');
  const reset=move({q:'',state:'',office:'',party:''});
  assert.equal(reset.searchParams.get('cycle'),'2026');
  for(const key of ['state','office','party']) assert.equal(reset.searchParams.get(key),'');
  assert.equal(reset.searchParams.has('q'),false);
});
test('history snapshots restore their own cycle and query and workspace keys remain separate',()=>{
  const future=move({cycle:'2028',q:'Future'});
  const old=candidateCycleFilters(resolveScope(location.search,{cycle:'2030'}),location.search,'2030');
  const next=candidateCycleFilters(resolveScope(future.search,{cycle:'2026'}),future.search,'2026');
  assert.equal(old.cycle,'2026'); assert.equal(old.q,'Warner');
  assert.equal(next.cycle,'2028'); assert.equal(next.q,'Future');
  assert.notEqual(scopeIdentity({id:1,firm_id:2},7),scopeIdentity({id:1,firm_id:2},8));
});

test('actual candidate hook navigates once per edit and sends the selected cycle to consumers',()=>{
  let route={...location}, currentScope={...scope}, renders=[], slot=0;
  const refs=[]; const destinations=[];
  const source=fs.readFileSync(new URL('../src/hooks/useCandidateCycleFilters.js',import.meta.url),'utf8')
    .replace(/^import .*;\n/gm,'').replace('export function','function');
  const context=vm.createContext({
    useCallback:fn=>fn,useMemo:fn=>fn(),useRef:value=>{const key=slot++;return refs[key]||(refs[key]={current:value});},
    useLocation:()=>route,useNavigate:()=>href=>{destinations.push(href);const url=new URL(href,'https://example.test');route={pathname:url.pathname,search:url.search,hash:url.hash};currentScope=resolveScope(url.search,currentScope);},
    useWorkflowScope:()=>({scope:currentScope,activeWorkspaceId:7}),candidateCycleFilters,candidateFilterHref,
  });
  vm.runInContext(source+'\nthis.hook=useCandidateCycleFilters;',context);
  function render(){slot=0;const value=context.hook({cycle:'2026'});renders.push(value[0].cycle);return value;}
  let [filters,set]=render();assert.equal(filters.cycle,'2026');
  set(prev=>({...prev,cycle:'2028'}));
  [filters,set]=render();assert.equal(filters.cycle,'2028');
  set(prev=>({...prev,q:'Future'}));
  [filters,set]=render();assert.equal(filters.cycle,'2028');assert.equal(filters.q,'Future');
  set({cycle:filters.cycle,q:'',state:'',office:'',party:''});
  [filters]=render();assert.equal(filters.cycle,'2028');assert.equal(filters.q,'');
  assert.equal(destinations.length,3);
  assert.deepEqual(renders,['2026','2028','2028','2028']);
});

test('candidate page has one filter navigation owner, cycle-specific empty state and filtered API request',()=>{
  const page=fs.readFileSync(new URL('../src/pages/Candidates.jsx',import.meta.url),'utf8');
  assert.match(page,/useCandidateCycleFilters\(initialFilters\)/);
  assert.doesNotMatch(page,/next\.set\("cycle", filters\.cycle\)/);
  assert.doesNotMatch(page,/setFilters\(\{ cycle: filters\.cycle[^\n]+navigate\("\/candidates"\)/);
  assert.match(page,/api\.candidates\(\{ \.\.\.filters, page: 1, limit: 24 \}\)/);
  assert.match(page,/No candidate records are available for \$\{filters\.cycle\}/);
});

test('actual list effect ignores an older cycle response after cleanup',async()=>{
  const page=fs.readFileSync(new URL('../src/pages/Candidates.jsx',import.meta.url),'utf8');
  const start=page.indexOf('  useEffect(() => {\n    let active = true;\n\n    async function loadCandidates()');
  const end=page.indexOf('  }, [filters, targetCandidateName]);',start);
  assert.ok(start>=0&&end>start);
  const source=page.slice(start,end)+'  }, [filters, targetCandidateName]);';
  let cleanup;const pending=[];let shown=null;
  const context=vm.createContext({
    useEffect:fn=>{cleanup=fn();},filters:{cycle:'2026'},targetCandidateName:'',workflow:{scope:{}},
    api:{candidates:params=>new Promise(resolve=>pending.push({params,resolve}))},
    setLoadingList(){},setListError(){},setData:value=>{shown=value;},setSelectedCandidateId(){},setSelectedDetail(){},fallbackDetail:{},normalizeCandidateName:row=>row.full_name||'',
  });
  vm.runInContext(source,context);cleanup();context.filters={cycle:'2028'};vm.runInContext(source,context);
  pending[1].resolve({total:0,results:[]});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(shown.total,0);assert.equal(shown.results.length,0);
  pending[0].resolve({total:1,results:[{id:12,full_name:'2026 candidate'}]});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(shown.total,0);assert.equal(shown.results.length,0);
  assert.deepEqual(pending.map(item=>item.params.cycle),['2026','2028']);
});
