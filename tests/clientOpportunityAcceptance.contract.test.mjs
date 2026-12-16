import test from 'node:test';
import assert from 'node:assert/strict';
import {checkClientOpportunityAcceptance} from '../scripts/checkClientOpportunityAcceptance.mjs';
function server({leak=false,empty=false,status=200}={}){
 const calls=[];
 const fetcher=async(url,options)=>{
  calls.push({url,method:options.method});assert.equal(options.method,'GET');
  const token=options.headers.Authorization?.split(' ')[1], firm=token==='A'?1:2, path=new URL(url).pathname;
  let code=200,body={};
  if(path==='/api/auth/me')body={user:{id:firm,firm_id:firm,role:'analyst'}};
  else if(!token)code=401;
  else if(path==='/api/revenue-pipeline/opportunities'){code=status;body={opportunities:empty?[]:[{id:firm}]};}
  else {const target=Number(path.split('/').at(-1));code=target===firm||leak?200:404;body={opportunity:{deal_id:target}};}
  return {status:code,json:async()=>body};
 };return {calls,fetcher};
}
const config={apiBase:'https://example.test/api',tokenA:'A',tokenB:'B'};
test('acceptance checker validates two distinct client firms and bidirectional record isolation using GET only',async()=>{
 const s=server();const result=await checkClientOpportunityAcceptance({...config,fetcher:s.fetcher});
 assert(result.ok);assert.equal(result.cross_firm_checks,2);assert.equal(result.mutations,0);assert.equal(s.calls.length,9);
});
test('acceptance checker fails when a foreign opportunity is readable',async()=>{
 const s=server({leak:true});await assert.rejects(checkClientOpportunityAcceptance({...config,fetcher:s.fetcher}),/Foreign opportunity denied/);
});
test('empty test firms produce incomplete rather than a false isolation pass',async()=>{
 const s=server({empty:true});const result=await checkClientOpportunityAcceptance({...config,fetcher:s.fetcher});assert(!result.ok);assert.equal(result.cross_firm_checks,0);
});
test('source or permissions errors cannot produce an acceptance pass',async()=>{
 for(const status of [403,503])await assert.rejects(checkClientOpportunityAcceptance({...config,fetcher:server({status}).fetcher}),/Client opportunity list/);
});
test('bad credentials or transport are rejected before requests',async()=>{
 for(const input of [{...config,tokenB:'A'},{...config,apiBase:'http://example.test/api'},{...config,apiBase:'https://name:secret@example.test/api'}])await assert.rejects(checkClientOpportunityAcceptance(input));
});
