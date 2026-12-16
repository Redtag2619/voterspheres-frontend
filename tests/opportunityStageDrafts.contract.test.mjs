import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {stageDraftFrom,selectOpportunityStage,stageDraftPayload} from '../src/lib/opportunityStageDrafts.js';
test('unvisited stage starts blank and returning restores the outgoing draft without mutating the saved record',()=>{
 const row={title:'Prospect',stage:'lead',notes:'Lead note',next_step:'Lead call',owner_user_id:1};
 let form=stageDraftFrom(row);form={...form,notes:'Unsaved Lead edit'};
 form=selectOpportunityStage(form,'prospect');assert.equal(form.notes,'');assert.equal(form.next_step,'');
 form={...form,notes:'Prospect note',next_step:'Meet'};form=selectOpportunityStage(form,'lead');
 assert.equal(form.notes,'Unsaved Lead edit');assert.equal(form.next_step,'Lead call');
 const payload=stageDraftPayload(form);assert.equal(payload.stage_notes_version,1);assert.equal(payload.stage_notes.prospect.notes,'Prospect note');assert.equal(row.notes,'Lead note');
});
test('saved stage-specific notes restore on revisit; explicit blanks stay blank',()=>{
 const form=stageDraftFrom({stage:'prospect',notes:'Current',next_step:'Meet',stage_notes:{lead:{notes:'Saved Lead',next_step:''},qualified:{notes:'',next_step:''}}});
 assert.equal(selectOpportunityStage(form,'lead').notes,'Saved Lead');
 assert.equal(selectOpportunityStage(form,'qualified').next_step,'');
 assert.equal(selectOpportunityStage(form,'unsupported'),form);
});
test('all six stages can have independent notes and next steps across a simulated save and reload',()=>{
 const stages=['lead','prospect','qualified','proposal','won','lost'];let form=stageDraftFrom({stage:'lead'});
 for(const stage of stages){form=selectOpportunityStage(form,stage);form={...form,notes:stage+' notes',next_step:stage+' next'};}
 const payload=stageDraftPayload(form);form=stageDraftFrom(payload);
 for(const stage of stages){const selected=selectOpportunityStage(form,stage);assert.equal(selected.notes,stage+' notes');assert.equal(selected.next_step,stage+' next');}
});
test('page requires backend capability before editing and resets task drafts on a stage switch',()=>{
 const code=fs.readFileSync(new URL('../src/pages/OpportunityWorkspace.jsx',import.meta.url),'utf8');
 assert.match(code,/options.stage_notes_version===1/);assert.match(code,/data\?\.stage_notes_version===1/);
 assert.match(code,/scopeReady&&stageNotesReady/);assert.match(code,/stageDraftPayload\(form\)/);
 assert.match(code,/field==='stage'\)\{setTaskTitle\(''\)/);assert.match(code,/Saved notes by stage/);
 assert.doesNotMatch(code,/localStorage|sessionStorage/);
});
