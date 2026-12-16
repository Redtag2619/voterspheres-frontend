import {draftFrom,stages} from './opportunityWorkflow.js';
const blank=()=>({notes:'',next_step:''});
export function stageDraftFrom(row={}){
 return {...draftFrom(row),stage_notes:{...(row.stage_notes||{}),[row.stage||'lead']:{notes:row.notes||'',next_step:row.next_step||''}}};
}
export function selectOpportunityStage(form,stage){
 if(!stages.includes(stage))return form;
 const stage_notes={...form.stage_notes,[form.stage]:{notes:form.notes||'',next_step:form.next_step||''}};
 return {...form,stage,stage_notes,...(stage_notes[stage]||blank())};
}
export function stageDraftPayload(form){
 return {...form,stage_notes_version:1,stage_notes:{...form.stage_notes,[form.stage]:{notes:form.notes||'',next_step:form.next_step||''}}};
}
