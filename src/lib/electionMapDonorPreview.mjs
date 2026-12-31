import {ELECTION_MAP_CYCLES,validateDonorCycle} from "./electionMapCycleRead.mjs";
export async function readMapDonorPreview(api,{state,cycle,candidate_id},signal) {
  if (!ELECTION_MAP_CYCLES.includes(cycle) || !/^[A-Z]{2}$/.test(state) ||
      typeof candidate_id!=="string" || !/^(?:[HSP]\d[A-Z]{2}\d{5}|P\d{8})$/.test(candidate_id))
    throw Error("A documented candidate ID is required for this donor preview.");
  const response=await api.get("/donors/network/map-preview",{
    params:{state,cycle,candidate_id},timeout:12000,signal,skipWorkspaceInjection:true
  });
  const data=validateDonorCycle(response?.data,cycle);
  if (data.ok!==true || data.schema!=="sr1322-map-donor-preview-v1" ||
      data.cycle!==Number(cycle) || data.state!==state || data.candidate_id!==candidate_id ||
      data.limit!==10 || data.complete_inventory!==false ||
      !["candidate","state","none"].includes(data.match_scope) ||
      data.returned!==data.results.length || data.returned>10 ||
      (data.match_scope==="none")!==(data.returned===0) ||
      data.results.some(row=>!row || row.state!==state ||
        (data.match_scope==="candidate" && row.candidate_id!==candidate_id) ||
        (data.match_scope==="state" && row.candidate_id===candidate_id))) {
    throw Error("The donor preview did not match the selected candidate, state and year.");
  }
  return data;
}
export function donorPreviewError(err) {
  if (err?.code==="ECONNABORTED" || err?.code==="ETIMEDOUT" ||
      err?.response?.data?.code==="MAP_DONOR_READ_TIMEOUT")
    return "Donor data is taking longer than expected. Retry the donor preview.";
  if (err?.response?.status===404)
    return "The new donor preview service is not available yet.";
  return err?.response?.data?.error || err?.message || "Failed to load donor preview.";
}
