import { api } from "../services/api";
function workspaceId(value) {
  const id = String(value ?? "").trim();
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) throw new Error("Select a valid workspace.");
  return id;
}
export async function fetchExecutiveAiCommand(workspace) {
  const id = workspaceId(workspace);
  const { data } = await api.get("/executive-ai-command", { params: { workspace_id: id } });
  if (!data || data.ok !== true) throw new Error(data?.error || "Command data unavailable.");
  if (String(data.workspace_id) !== id) throw new Error("Command response workspace does not match selection.");
  if (!Array.isArray(data.missions) || !Array.isArray(data.timeline)) throw new Error("Invalid command response.");
  return { ...data, brief: data.brief ?? null, summary: data.summary ?? {} };
}
export async function seedExecutiveAiCommand() {
  throw new Error("Sample seeding is disabled. Existing records are preserved.");
}
export async function generateExecutiveAiMission() {
  throw new Error("Evidence-backed mission generation is not connected.");
}
