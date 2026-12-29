import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { directoryParams,validateDirectory,safeLink,displayText,shownRange,importMessage } from "../src/lib/politicalSignalDirectoryRead.mjs";
const params={limit:50,offset:300};
function sample(){
 return {ok:true,schema:"ni13-signal-directory-v1",scope:"news",filters:params,
 summary:{total:705,news:705,non_news:0,fec_or_fundraising:0,critical:2,high:10,stored_url_count:703,missing_observed:1,positive:65,negative:10,neutral:628,unclassified:2},
 pagination:{...params,returned:50,total_matching:705,total_scope:705,has_previous:true,has_next:true,offset_limit:1000000,ordering:"observed_at_desc_created_at_desc_id_desc"},
 coverage:{total_sources:1,returned:1,truncated:false,sources:[{source:"RSS",records:705}],source_availability_rechecked:false},
 capabilities:{all_signals:false,news_narratives:true,narrative_workflows:false,manual_signal:false,import_news:false},
 results:Array.from({length:50},(_,i)=>({id:405-i,title:"A",summary:"B",signal_type:"news",narrative_classification:"neutral"}))};
}
test("server paging beyond 250 and count preserved",()=>{const data=validateDirectory(sample(),"news",params);assert.equal(shownRange(data.pagination),"301-350");assert.equal(data.summary.total,705);});
test("wrong scope, malformed result, inconsistent totals, duplicate or unauthorized response fails closed",()=>{
 for(const d of [{...sample(),scope:"all"},{...sample(),results:[]},{...sample(),summary:{...sample().summary,total:0}},{...sample(),capabilities:{...sample().capabilities,news_narratives:false}},{...sample(),results:sample().results.map(x=>({...x,id:1}))}])assert.throws(()=>validateDirectory(d,"news",params));
});
test("filters use explicit scope and never client firm or workspace",()=>{
 assert.deepEqual(directoryParams({state:"LA",q:" test ",direction:"neutral",type:"fec",firm_id:1,workspace_id:1},50,0,"news"),{limit:50,offset:0,state:"LA",q:"test",direction:"neutral"});
 assert.deepEqual(directoryParams({direction:"neutral",type:"fec"},25,0,"all"),{limit:25,offset:0,type:"fec"});
});
test("unsafe links rejected, content inert and import failure not success",()=>{
 for(const s of ["javascript:alert(1)","https://user@example.com","data:text/html,x","https://example.com/ x"])assert.equal(safeLink(s),null);
 assert.equal(safeLink("https://example.com/article"),"https://example.com/article");
 assert.equal(displayText("<b>Example</b> &amp; text"),"Example & text");
 assert.match(importMessage({ok:false,status:"partial_failure",inserted:2,failed:1}),/partially completed.*2 inserted; 1 failed/);
});
test("legacy routes share component, scope-specific APIs bypass workspace injection, safe navigation and no automatic ingestion",()=>{
 const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("src/pages/LivePoliticalSignals.jsx"),/PoliticalNarrativeIntelligence scope="all"/);
 assert.match(read("src/pages/NewsNarrativeIntelligence.jsx"),/PoliticalNarrativeIntelligence scope="news"/);
 const api=read("src/services/api.js");
 assert.match(api,/http\.get\("\/political-signals\/directory", \{ params, signal, skipWorkspaceInjection: true \}\)/);
 assert.match(api,/http\.get\("\/news-narrative\/directory", \{ params, signal, skipWorkspaceInjection: true \}\)/);
 const ui=read("src/pages/PoliticalNarrativeIntelligence.jsx");
 assert.match(ui,/new AbortController/);assert.match(ui,/response\?\.key===requestKey/);assert.match(ui,/cap\?\.import_news/);
 assert.match(ui,/onClick=\{\(\)=>mutate\("import"\)\}/);assert.ok(!ui.includes("dangerouslySetInnerHTML"));
});
