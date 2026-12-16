import {pathToFileURL} from "node:url";
import path from "node:path";
// Read-only acceptance checks. Tokens stay in environment variables and are never logged.
export async function checkClientOpportunityAcceptance({apiBase,tokenA,tokenB,fetcher=fetch}) {
 const base=new URL(apiBase);
 if(base.protocol!=='https:' && !(['localhost','127.0.0.1'].includes(base.hostname)&&base.protocol==='http:'))throw Error('Use HTTPS, or HTTP localhost.');
 if(base.username||base.password||base.search||base.hash)throw Error('API base must not contain credentials, query or fragment.');
 if(!tokenA||!tokenB||tokenA===tokenB)throw Error('Two distinct client account tokens are required.');
 const checks=[];
 const request=async(path,token)=>{
  const response=await fetcher(base.href.replace(/\/$/,'')+path,{method:'GET',redirect:'error',headers:token?{Authorization:'Bearer '+token}:{},signal:AbortSignal.timeout(20000)});
  const body=await response.json().catch(()=>null);return {status:response.status,body};
 };
 const record=(name,pass)=>{checks.push({name,pass:Boolean(pass)});if(!pass)throw Error('Acceptance check failed: '+name);};
 const actors=[];
 for(const token of [tokenA,tokenB]){
  const r=await request('/auth/me',token),u=r.body?.user||r.body;
  record('Client authentication '+(actors.length+1),r.status===200&&u?.id&&u?.firm_id);
  record('Non-platform account '+(actors.length+1),!['platform_admin','super_admin','platform_operator'].includes(String(u.role).toLowerCase()));
  actors.push(u);
 }
 record('Accounts belong to different firms',String(actors[0].firm_id)!==String(actors[1].firm_id));
 const anonymous=await request('/revenue-pipeline/opportunities',null);
 record('Anonymous opportunities request denied',[401,403].includes(anonymous.status));
 const lists=[];
 for(const [i,token] of [tokenA,tokenB].entries()){
  const r=await request('/revenue-pipeline/opportunities',token);
  record('Client opportunity list '+(i+1),r.status===200&&Array.isArray(r.body?.opportunities));lists.push(r.body.opportunities);
 }
 let crossChecks=0;
 for(const [i,rows] of lists.entries()){
  if(!rows.length)continue;
  const target=rows[0].id;
  record('Valid saved opportunity ID '+(i+1),/^[1-9]\d*$/.test(String(target)));
  const own=await request('/revenue-pipeline/opportunities/'+target,[tokenA,tokenB][i]);
  record('Own opportunity readable '+(i+1),own.status===200&&String(own.body?.opportunity?.deal_id)===String(target));
  const foreign=await request('/revenue-pipeline/opportunities/'+target,[tokenB,tokenA][i]);
  record('Foreign opportunity denied '+(i+1),[403,404].includes(foreign.status));crossChecks++;
 }
 return {ok:crossChecks===2,checks,cross_firm_checks:crossChecks,mutations:0,note:crossChecks===2?'API read checks passed. Complete the browser checklist separately.':'Incomplete: both test firms need a saved research-linked opportunity for bidirectional checks.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 try{
  const result=await checkClientOpportunityAcceptance({apiBase:process.env.VS_ACCEPTANCE_API_BASE,tokenA:process.env.VS_ACCEPTANCE_CLIENT_A_TOKEN,tokenB:process.env.VS_ACCEPTANCE_CLIENT_B_TOKEN});
  console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=2;
 }catch{console.error('Client acceptance failed. Check URL, account permissions, tokens and fixture opportunities. No write requests were made.');process.exitCode=1;}
}
