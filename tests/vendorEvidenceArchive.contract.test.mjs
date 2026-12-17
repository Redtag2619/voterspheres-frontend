import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {vendorEvidenceContext} from '../src/lib/vendorEvidenceContext.js';
import {ledgerResponse,appendLedgerRows} from '../src/lib/vendorLedger.js';
const panel=fs.readFileSync(new URL('../src/components/consultants/SharedConsultantEvidencePanel.jsx',import.meta.url),'utf8');
const archive=fs.readFileSync(new URL('../src/components/consultants/VendorLedgerPanel.jsx',import.meta.url),'utf8');
test('selected name and cycle stay explicit; long names are not silently truncated',()=>{
 assert.deepEqual(vendorEvidenceContext(' Missionwired ','2028'),{name:'Missionwired',cycle:'2028'});
 assert.equal(vendorEvidenceContext('x'.repeat(101),'2030').name.length,101);
 assert.deepEqual(vendorEvidenceContext(null,null),{name:'',cycle:'2026'});
});
test('vendor and consultant panels use existing archive while snapshot stays separate',()=>{
 assert.match(panel,/\['vendor','consultant'\]\.includes\(kind\)/);
 assert.match(panel,/<VendorLinkedEvidence vendor=\{props.entityName\} cycle=\{props.cycle\}/);
 assert.match(panel,/<VendorLedgerPanel initialName=\{name\} initialCycle=\{cycle\} embedded/);
 assert.match(panel,/Additional consultant-directory snapshot/);
 assert.match(panel,/const key=JSON.stringify\(\[kind,entityName,committeeId,String\(cycle\),contextKey\]\)/);
});
test('embedded archive starts with selected query, bounded requests and visible results',()=>{
 assert.match(archive,/\[query,setQuery\]=useState\(initial.name\)/);
 assert.equal((archive.match(/timeout:15000,skipWorkspaceInjection:true/g)||[]).length,3);
 assert.match(archive,/open=\{embedded\|\|undefined\}/);
 assert.match(archive,/cursor:page.next_cursor/);
 assert.match(archive,/No matching records in the inspected windows/);
 assert.match(archive,/query.length>100/);
});
test('unavailable storage remains distinct from readable empty window',()=>{
 assert.equal(ledgerResponse({ok:true,available:false,records:[]}).available,false);
 assert.equal(ledgerResponse({ok:true,available:true,records:[],examined:250,has_more:true,next_cursor:'next'}).has_more,true);
 assert.throws(()=>ledgerResponse({ok:true,available:true,records:[],examined:250,has_more:true}));
});
test('archive pagination retains separate provider versions and removes exact repeats',()=>{
 const a={record_key:['2026','a'],source_payload_sha256:'one'};
 const b={...a,source_payload_sha256:'two'};
 assert.deepEqual(appendLedgerRows([a],[a,b]),[a,b]);
});
