export const STATES = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
export const TYPES = ["news","polling","fundraising","turnout","fec","vendor","mailops","general"];
export const DIRECTIONS = ["positive","negative","neutral","unclassified"];
export const SEVERITIES = ["low","medium","high","critical","unclassified"];
export const EMPTY_FILTERS = Object.freeze({q:"",state:"",type:"",severity:"",direction:"",source:"",from:"",to:""});
export function directoryParams(filters,limit,offset,scope){
 const p={limit,offset};
 for(const k of Object.keys(EMPTY_FILTERS)){
   if(scope==="news"&&k==="type"||scope==="all"&&k==="direction")continue;
   const v=String(filters[k]??"").trim();if(v)p[k]=v;
 }
 return p;
}
export function safeLink(raw){
 if(typeof raw!=="string"||raw.length>4096||/[\u0000-\u0020\u007f]/.test(raw))return null;
 try{const u=new URL(raw);return ["https:","http:"].includes(u.protocol)&&u.hostname&&!u.username&&!u.password?raw:null;}catch{return null;}
}
const count=v=>Number.isSafeInteger(v)&&v>=0;
const invariant=(test)=>{if(!test)throw new Error("The intelligence directory returned an incompatible response. Refresh or try again.");};
export function validateDirectory(data,scope,params){
 invariant(data?.ok===true&&data.schema==="ni13-signal-directory-v1"&&data.scope===scope);
 const p=data.pagination,s=data.summary,c=data.coverage,cap=data.capabilities;
 const metricKeys=["total","news","non_news","fec_or_fundraising","critical","high","stored_url_count","missing_observed"];
 invariant(s&&metricKeys.every(k=>count(s[k]))&&s.total===s.news+s.non_news&&s.critical+s.high<=s.total&&metricKeys.every(k=>s[k]<=s.total));
 if(scope==="news")invariant(s.news===s.total&&DIRECTIONS.every(k=>count(s[k]))&&DIRECTIONS.reduce((sum,k)=>sum+s[k],0)===s.total);
 invariant(p&&p.limit===params.limit&&p.offset===params.offset&&count(p.total_matching)&&p.total_scope===s.total&&p.total_matching<=s.total&&p.offset_limit===1000000&&p.ordering==="observed_at_desc_created_at_desc_id_desc");
 invariant(data.filters&&Object.entries(params).every(([k,v])=>data.filters[k]===v));
 invariant(Array.isArray(data.results)&&data.results.length===Math.min(p.limit,Math.max(0,p.total_matching-p.offset))&&p.returned===data.results.length);
 invariant(p.has_previous===(p.offset>0)&&p.has_next===(p.offset+p.returned<p.total_matching&&p.offset+p.limit<=p.offset_limit));
 invariant(data.results.every(r=>r&&Number.isSafeInteger(r.id)&&r.id>0&&typeof r.title==="string"&&typeof r.summary==="string"&&(scope!=="news"||r.signal_type==="news"&&DIRECTIONS.includes(r.narrative_classification)))&&new Set(data.results.map(r=>r.id)).size===data.results.length);
 invariant(c&&count(c.total_sources)&&c.total_sources<=s.total&&Array.isArray(c.sources)&&c.returned===c.sources.length&&c.returned===Math.min(c.total_sources,25)&&c.truncated===(c.total_sources>c.returned)&&c.source_availability_rechecked===false&&c.sources.every(r=>r&&count(r.records)&&r.records>0));
 const covered=c.sources.reduce((n,r)=>n+r.records,0);
 invariant(covered<=s.total&&(c.truncated||covered===s.total));
 invariant(cap&&["all_signals","news_narratives","narrative_workflows","manual_signal","import_news"].every(k=>typeof cap[k]==="boolean")&&(scope==="news"?cap.news_narratives:cap.all_signals)&&(!cap.import_news||cap.news_narratives)&&(!cap.manual_signal||cap.all_signals));
 return data;
}
export function displayText(raw){
 // Treat all stored text as inert plain text. Decode only a small safe entity set.
 return String(raw??"").replace(/<!\[CDATA\[|\]\]>/g,"").replace(/<[^>]*>/g," ").replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39|#34);/g,t=>({"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'","&#39;":"'","&#34;":'"',"&nbsp;":" "})[t]).replace(/\s+/g," ").trim();
}
export function shownRange(p){
 if(!p.returned)return "0 displayed";
 return (p.offset+1).toLocaleString()+"-"+(p.offset+p.returned).toLocaleString();
}
export function importMessage(r){
 if(!r||typeof r!=="object")return "Import result could not be confirmed. Refresh before retrying.";
 const bits=["inserted","skipped","withheld","failed"].filter(k=>count(r[k])).map(k=>r[k].toLocaleString()+" "+k);
 return (r.ok===true?"Import finished.":r.status==="partial_failure"?"Import partially completed; some sources failed.":"Import did not complete.")+(bits.length?" "+bits.join("; ")+".":"");
}
