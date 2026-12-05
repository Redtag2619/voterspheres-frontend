import { api } from "../services/api";
function requireWorkspace(value) {
 const id=String(value ?? "").trim();
 if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(Number(id)))throw new Error("Select a valid workspace.");
 return id;
}
export async function fetchAutonomousCampaignOperations(workspace) {
 const id=requireWorkspace(workspace);
 const {data}=await api.get("/autonomous-campaign-operations",{params:{workspace_id:id}});
 if(!data||data.ok!==true)throw new Error(data?.error||"Operations data unavailable.");
 if(String(data.workspace_id)!==id)throw new Error("Operations response workspace does not match selection.");
 for(const field of ["plans","alerts","playbooks"])if(!Array.isArray(data[field]))throw new Error("Invalid operations response.");
 return {...data,summary:data.summary??{}};
}
export async function seedAutonomousCampaignOperations(){throw new Error("Sample seeding is disabled. Existing plans are preserved.");}
export async function generateAutonomousOperationPlan(){throw new Error("Fixed-template generation is disabled.");}
export async function getAutonomousCampaignOperationsHealth(workspace){
 const id=requireWorkspace(workspace);
 const {data}=await api.get("/autonomous-campaign-operations/health",{params:{workspace_id:id}});
 if(!data||data.ok!==true||String(data.workspace_id)!==id)throw new Error("Operations health unavailable.");
 return data;
}
