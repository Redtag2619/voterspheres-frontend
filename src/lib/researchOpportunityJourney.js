import {canAccessRoute, getRouteRule} from './entitlements.js';
import {hasAllPermissions, PERMISSIONS} from './permissions.js';

export const JOURNEY_PATH = '/research-to-opportunity';
export const journeySteps = [
  {key:'research', label:'Research', path:'/candidates', permission:PERMISSIONS.VIEW_CANDIDATES, description:'Find a candidate, consultant or vendor. Review the source, date and coverage.'},
  {key:'create', label:'Create opportunity', path:'/revenue-pipeline', permission:PERMISSIONS.VIEW_COMMAND_CENTER, description:'Use Create opportunity on a research record to retain its source reference.'},
  {key:'assign', label:'Assign', path:'/command-center', permission:PERMISSIONS.VIEW_COMMAND_CENTER, description:'Choose an opportunity owner, save a next step and create a linked follow-up task.'},
  {key:'manage', label:'Manage', path:'/revenue-pipeline', permission:PERMISSIONS.VIEW_COMMAND_CENTER, description:'Open the opportunity to update notes, review source changes and advance its stage.'},
  {key:'close', label:'Close', path:'/revenue-pipeline', permission:PERMISSIONS.VIEW_COMMAND_CENTER, description:'Record Won or Lost when confirmed. Document the outcome in owner notes and save.'},
];

export function journeyAccess(access, step) {
  const allowed = Boolean(access?.user) && canAccessRoute({...access, pathname:step.path}) && hasAllPermissions(access.user,[step.permission]);
  return {allowed, requirement:allowed ? '' : `Requires appropriate role access${getRouteRule(step.path)?.minimumPlan ? ' and '+getRouteRule(step.path).minimumPlan+' plan access' : ''}.`};
}

export function journeyPhase(pathname) {
  if (/^\/revenue-pipeline\/opportunities\/new\/?$/.test(pathname)) return 'create';
  if (/^\/revenue-pipeline(?:\/|$)/.test(pathname)) return 'manage';
  if (['/command-center','/task-ownership'].includes(pathname)) return 'assign';
  if (['/candidates','/vendors','/consultants','/consultant-intel','/political-intelligence','/campaign-finance-intelligence'].some(p=>pathname===p||pathname.startsWith(p+'/'))) return 'research';
  return null;
}

export const stageGuidance = {
  lead:'Confirm the source record is relevant and add a reason to pursue it.',
  prospect:'Identify the contact and record the outreach or discovery step.',
  qualified:'Document the need, fit and agreed next action.',
  proposal:'Record the proposal discussion, follow-up and expected decision in your notes.',
  won:'Record the confirmed agreement and handoff in your notes. Review remaining tasks.',
  lost:'Record why the opportunity closed and whether a future follow-up is appropriate.',
};

// Only saved server data establishes progress; edits in the form are not completion.
export function savedOpportunityProgress(data) {
  const row=data?.opportunity;
  if (!row) return [];
  const closed=['won','lost'].includes(row.stage);
  return [
    {label:'Opportunity saved', done:Boolean(row.deal_id)},
    {label:'Owner assigned', done:Boolean(row.owner_user_id)},
    {label:'Next step recorded', done:Boolean(String(row.next_step||'').trim())},
    {label:'Follow-up task linked', done:Array.isArray(data.tasks)&&data.tasks.length>0},
    {label:'Outcome recorded', done:closed},
  ];
}
