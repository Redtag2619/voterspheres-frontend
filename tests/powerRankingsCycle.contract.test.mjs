import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rankingsForCycle } from '../src/lib/powerRankingsCycle.js';
const row = year => ({candidate_id:'H6LA05234',name:'Recorded candidate',source:'FEC',election_year:year});
test('each future cycle retains only its recorded FEC rows',()=>{for(const cycle of [2026,2028,2030,2032])assert.equal(rankingsForCycle({results:[row(cycle)]},cycle)[0].cycle,cycle);});
test('an empty future cycle stays empty',()=>assert.deepEqual(rankingsForCycle({results:[]},2032),[]));
test('mismatched or missing cycles are rejected instead of relabeled',()=>{assert.throws(()=>rankingsForCycle({results:[row(2026)]},2028),/does not match/);assert.throws(()=>rankingsForCycle({results:[row(undefined)]},2028),/does not match/);});
test('directory selector forwards the explicit cycle and resets the page on selection changes',()=>{
 const source=fs.readFileSync(new URL('../src/pages/PowerRankings.jsx',import.meta.url),'utf8');
 assert.match(source,/rankingsSearch\(location.search\)/);
 assert.match(source,/params, timeout:30000, skipWorkspaceInjection:true/);
 assert.match(source,/update\(\{\.\.\.params,cycle:event.target.value,offset:0\}\)/);
 assert.match(source,/rankings-election-cycle/);
 assert.match(source,/active = false; controller.abort\(\)/);
 assert.match(source,/readDirectoryPage\(response.data, params\)/);
});
