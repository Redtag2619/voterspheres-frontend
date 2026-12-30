export const CAMPAIGN_TEAM_FIELDS = Object.freeze([
  {key:"chief_of_staff_name",label:"Chief of Staff"},
  {key:"campaign_manager_name",label:"Campaign Manager"},
  {key:"finance_director_name",label:"Finance Director"},
  {key:"political_director_name",label:"Political Director"}
].map(Object.freeze));
export function campaignTeamSnapshot(profile){
  return Object.fromEntries(CAMPAIGN_TEAM_FIELDS.map(({key})=>[key,typeof profile?.[key]==="string"?profile[key]:""]));
}
export function buildCampaignTeamPatch(original,draft) {
  const changes={},expected={};
  for(const {key} of CAMPAIGN_TEAM_FIELDS) {
    const prev=original[key]||null;
    const value=draft[key];
    if(value===original[key])continue;
    if(typeof value!=="string"||value.length>200||/[\x00-\x1f\x7f]/.test(value))throw new Error("Enter a single name of at most 200 characters.");
    const next=value.trim()||null;
    if(next!==prev){changes[key]=next;expected[key]=prev;}
  }
  return Object.keys(changes).length ? {changes,expected} : null;
}
export function canEditCampaignTeam({isPlatformAdmin,loading,isAuthenticated,selectedId,detailId,detailReady,busy}){
  return Boolean(isPlatformAdmin===true && loading===false && isAuthenticated===true &&
    detailReady && !busy && /^[1-9]\d*$/.test(String(selectedId)) &&
    String(selectedId)===String(detailId));
}
export function validateCampaignTeamResponse(payload,candidateId){
  if(payload?.ok!==true || String(payload.candidate_id)!==String(candidateId) ||
    !payload.team || CAMPAIGN_TEAM_FIELDS.some(({key})=>!Object.hasOwn(payload.team,key) ||
    (payload.team[key]!==null && typeof payload.team[key]!=="string")))throw new Error("The save response could not be verified. Reload the candidate before retrying.");
  return Object.fromEntries(CAMPAIGN_TEAM_FIELDS.map(({key})=>[key,payload.team[key]]));
}
export function mergeCampaignTeam(detail,candidateId,team) {
  if(!detail?.profile || String(detail.candidate?.id)!==String(candidateId))return detail;
  return {...detail,candidate:{...detail.candidate,...team},profile:{...detail.profile,...team}};
}
