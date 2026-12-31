import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
 rankingsSearch,writeRankingsSearch,mapSearch,writeMapSearch,consultantSearch,writeConsultantSearch,
 CONSULTANT_DEFAULTS,pagePosition,canAdvance,RANKINGS_MAX_OFFSET,CONSULTANT_MAX_OFFSET
} from '../src/lib/directoryNavigationSR132.mjs';

test('national defaults preserve the established 2026 baseline, not a silently advanced calendar year',()=>{
 assert.deepEqual(rankingsSearch(''),{cycle:'2026',limit:50,offset:0,q:'',state:'',office:'',party:''});
 assert.deepEqual(mapSearch(''),{cycle:'2026',state:'',office:''});
 assert.deepEqual(consultantSearch('?cycle=2032'),CONSULTANT_DEFAULTS);
});
test('all supported federal years round-trip; explicit unsupported or duplicate years stop rather than showing the wrong year',()=>{
 for(const cycle of ['2026','2028','2030','2032']){
  assert.equal(rankingsSearch('?cycle='+cycle).cycle,cycle);
  assert.equal(mapSearch('?cycle='+cycle).cycle,cycle);
 }
 for(const query of ['?cycle=2027','?cycle=2034','?cycle=','?cycle=2026&cycle=2028']){
  assert.equal(rankingsSearch(query).cycle,'');
  assert.equal(mapSearch(query).cycle,'');
 }
});
test('rankings round-trip search, page size, offset, cycle and unrelated parameters with escaped values',()=>{
 const query='?workspace_id=7&other=a&other=b&cycle=2026&candidate_id=H6LA00001';
 const next={cycle:'2028',limit:25,offset:75,q:'A & B',state:'LA',office:'U.S. House',party:'DEM'};
 const url=writeRankingsSearch(query,next);
 assert.deepEqual(rankingsSearch(url),next);
 const p=new URLSearchParams(url);
 assert.equal(p.get('workspace_id'),'7');assert.deepEqual(p.getAll('other'),['a','b']);assert.equal(p.has('candidate_id'),false);
 const same=writeRankingsSearch('?cycle=2028&candidate_id=H6LA00001',next);
 assert.equal(new URLSearchParams(same).get('candidate_id'),'H6LA00001');
});
test('simulated history entries restore the exact committed query, not an abandoned search draft',()=>{
 const initial=writeRankingsSearch('',{...rankingsSearch(''),q:'Smith',offset:50});
 const next=writeRankingsSearch(initial,{...rankingsSearch(initial),q:'Jones',offset:0});
 assert.equal(rankingsSearch(initial).q,'Smith');assert.equal(rankingsSearch(initial).offset,50);
 assert.equal(rankingsSearch(next).q,'Jones');assert.equal(rankingsSearch(next).offset,0);
 assert.equal(rankingsSearch(writeRankingsSearch(next,{...rankingsSearch(next),limit:100,offset:0})).limit,100);
});
test('malformed or repeated fields never become out-of-contract requests',()=>{
 const r=rankingsSearch('?cycle=2026&rank_limit=99&rank_offset=51&rank_state=123&rank_q=a&rank_q=b&rank_office=%00House');
 assert.deepEqual(r,rankingsSearch('?cycle=2026'));
 for(const value of ['-50','1.2','1e3','00050','1000050','999999999999999999']){
  assert.equal(rankingsSearch('?rank_offset='+value).offset,0);
 }
 assert.equal(rankingsSearch('?rank_offset=1000000').offset,RANKINGS_MAX_OFFSET);
 assert.equal(rankingsSearch('?rank_q='+('a'.repeat(101))).q,'');
});
test('map filters are independent of rankings and shared workflow parameters; explicit cycle changes clear candidate and map filters',()=>{
 const q='?cycle=2028&state=MI&rank_state=AZ&candidate_id=S8MI00001';
 assert.deepEqual(mapSearch(q),{cycle:'2028',state:'',office:''});
 const scoped=writeMapSearch(q,{cycle:'2028',state:'Louisiana',office:'Senate'});
 assert.deepEqual(mapSearch(scoped),{cycle:'2028',state:'Louisiana',office:'Senate'});
 const changed=writeMapSearch(scoped,{cycle:'2030',state:'',office:''});
 assert.deepEqual(mapSearch(changed),{cycle:'2030',state:'',office:''});
 const p=new URLSearchParams(changed);assert.equal(p.get('state'),'MI');assert.equal(p.get('rank_state'),'AZ');assert.equal(p.has('candidate_id'),false);
});
test('consultant directory has no election scope; public name, qualification and contact filters round-trip and unsupported filters are ignored',()=>{
 const next={...CONSULTANT_DEFAULTS,q:'Firm & Partners',contact:'complete',specialty:'direct_mail',evidence:'documented',offset:50};
 const url=writeConsultantSearch('?cycle=2032&rank_q=Test&workspace_id=3',next);
 assert.deepEqual(consultantSearch(url),next);
 const p=new URLSearchParams(url);assert.equal(p.get('cycle'),'2032');assert.equal(p.get('rank_q'),'Test');
 assert.deepEqual(consultantSearch('?cm_contact=unknown&cm_specialty=other&cm_evidence=x&cm_offset=10025&cm_q=%7F'),CONSULTANT_DEFAULTS);
 assert.equal(consultantSearch('?cm_offset=10000').offset,CONSULTANT_MAX_OFFSET);
 assert.equal(consultantSearch('?cm_offset=3').offset,0);
});
test('pagination labels and next boundaries do not imply nonexistent pages',()=>{
 assert.equal(pagePosition(0,50,0),'No matching records');
 assert.equal(pagePosition(100,50,99),'Page outside current results');
 assert.equal(pagePosition(50,50,51),'Page 2 of 2');
 assert.equal(canAdvance(0,50,51,RANKINGS_MAX_OFFSET),true);
 assert.equal(canAdvance(50,50,100,RANKINGS_MAX_OFFSET),false);
 assert.equal(canAdvance(1000000,50,1000100,RANKINGS_MAX_OFFSET),false);
 assert.equal(canAdvance(10000,25,10100,CONSULTANT_MAX_OFFSET),false);
});
const page=name=>fs.readFileSync(new URL('../src/pages/'+name+'.jsx',import.meta.url),'utf8');
test('rankings and marketplace route changes use keyed responses; no stale pages, independent refresh, first page recovery and no storage',()=>{
 const r=page('PowerRankings'),c=page('ConsultantMarketplace');
 for(const code of [r,c]){
  assert.match(code,/location\.key/);
  assert.match(code,/navigate\(\{pathname:location.pathname,search,hash:location.hash\},\{state:location.state\}\)/);
  assert.match(code,/controller\.abort\(\)/);
  assert.match(code,/pagePosition\(/);assert.match(code,/canAdvance\(/);
  assert.doesNotMatch(code,/localStorage|sessionStorage|window\.history/);
 }
 assert.match(r,/response\?\.key === requestKey \? response : null/);
 assert.match(r,/if \(!cycle \|\| !user\?\.firm_id\) return/);
 assert.match(r,/FecCandidateLink id=\{row.id\} cycle=\{cycle\}/);
 assert.match(c,/read\?\.key===key\?read:null/);
 assert.match(c,/setFilters\(f=>\(\{\.\.\.f,offset:0\}\)\)/);
});
test('map state, office, drilldown and tooltip are scoped to the current route; refresh retains the view',()=>{
 const m=page('ElectionMap');
 assert.match(m,/detail\?\.key === detailKey \? detail.value/);
 assert.match(m,/tooltipState.key === detailKey/);
 assert.match(m,/if \(!cycle\) return/);
 assert.match(m,/updateRoute\(\{cycle:next,state:"",office:""\}\)/);
 assert.match(m,/const refreshMap = \(\) => \{\s*hideTooltip\(\);\s*setRevision/);
 assert.match(m,/mapResponse.key !== requestKey/);
});
test('tenant narrative retains local search state and original scope; out-of-range pages can return to first page',()=>{
 const n=page('PoliticalNarrativeIntelligence');
 assert.match(n,/directoryParams\(filters,limit,offset,scope\)/);
 assert.match(n,/response\?\.key===requestKey/);
 assert.match(n,/onClick=\{\(\)=>setOffset\(0\)\}>First/);
 assert.match(n,/pagePosition\(offset,limit,p.total_matching\)/);
 assert.doesNotMatch(n,/useSearchParams|useNavigate|sessionStorage|localStorage/);
});
