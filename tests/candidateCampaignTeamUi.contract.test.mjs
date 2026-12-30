import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {CAMPAIGN_TEAM_FIELDS,campaignTeamSnapshot,buildCampaignTeamPatch,canEditCampaignTeam,validateCampaignTeamResponse,mergeCampaignTeam} from "../src/lib/candidateCampaignTeam.mjs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const [f,g]=CAMPAIGN_TEAM_FIELDS.map(x=>x.key);
test("exactly the four existing team fields are displayed and edited",()=>{
 assert.deepEqual(CAMPAIGN_TEAM_FIELDS.map(x=>x.label),["Chief of Staff","Campaign Manager","Finance Director","Political Director"]);
 const snapshot=campaignTeamSnapshot({[f]:"Name",email:"private"});assert.equal(snapshot[f],"Name");assert(!Object.hasOwn(snapshot,"email"));
});
test("unchanged fields and blanks are omitted, explicitly cleared names use null",()=>{
 const previous=campaignTeamSnapshot({[f]:"Original", [g]:"Other"});
 assert.equal(buildCampaignTeamPatch(previous,{...previous}),null);
 assert.deepEqual(buildCampaignTeamPatch(previous,{...previous,[f]:"  New Name  "}),{changes:{[f]:"New Name"},expected:{[f]:"Original"}});
 assert.deepEqual(buildCampaignTeamPatch(previous,{...previous,[f]:""}),{changes:{[f]:null},expected:{[f]:"Original"}});
 assert.throws(()=>buildCampaignTeamPatch(previous,{...previous,[f]:"x\ny"}));
});
test("current authenticated platform admin and matching loaded record required",()=>{
 const allowed={isPlatformAdmin:true,loading:false,isAuthenticated:true,selectedId:"7",detailId:7,detailReady:true};
 assert(canEditCampaignTeam(allowed));
 for(const piece of [{isPlatformAdmin:false},{loading:true},{isAuthenticated:false},{detailId:8},{selectedId:null},{detailReady:false},{busy:true}]) assert(!canEditCampaignTeam({...allowed,...piece}));
});
test("save response identity must match; merge changes only the team fields on that candidate",()=>{
 const team=Object.fromEntries(CAMPAIGN_TEAM_FIELDS.map(({key})=>[key,key===f?"New":null]));
 const payload={ok:true,candidate_id:"7",team:{...team,email:"injected"}};
 const validated=validateCampaignTeamResponse(payload,"7");
 assert.deepEqual(validated,team);
 assert.throws(()=>validateCampaignTeamResponse(payload,"8"));
 assert.throws(()=>validateCampaignTeamResponse({ok:true,candidate_id:"7",team:{[f]:"New"}},"7"));
 const detail={candidate:{id:7,phone:"123"},profile:{[f]:"Original",phone:"123",locked_fields:{phone:true},is_verified:true}};
 const next=mergeCampaignTeam(detail,"7",validated);
 assert.equal(next.profile[f],"New");assert.equal(next.profile.phone,"123");assert.deepEqual(next.profile.locked_fields,{phone:true});assert.equal(next.profile.is_verified,true);
 assert.equal(mergeCampaignTeam(detail,"8",validated),detail);
});
test("actual panel opens latest selected record, scopes PATCH, prevents duplicate submissions and supports cancel",()=>{
 const p=read("src/pages/Candidates.jsx"),component=p.slice(p.indexOf("function CampaignTeamEditor("),p.indexOf("function MetricChip("));
 assert.match(component,/api\.get\(`\/candidates\/\$\{candidateId\}`/);
 assert.match(component,/api\.patch\(`\/candidates\/\$\{candidateId\}\/campaign-team`, body/);
 assert.match(component,/if \(!canEdit \|\| busy \|\| !draft \|\| !original \|\| conflict \|\| pending\.current\) return/);
 assert.match(component,/validateCampaignTeamResponse\(response\?\.data, candidateId\)/);
 assert.match(component,/if \(!mounted\.current\) return/);
 assert.match(component,/Edit Campaign Team/);assert.match(component,/Save Campaign Team/);assert.match(component,/>Cancel<\/button>/);
 assert.match(p,/canEdit=\{canEditCampaignTeam\(\{/);
 assert.match(p,/onSaved=\{\(id, team\) => setSelectedDetail\(prev => mergeCampaignTeam\(prev, id, team\)\)\}/);
 assert.match(p,/key=\{`\$\{filters.cycle\}:\$\{selectedCandidateId\}:\$\{detailCandidate.id\}/);
});
