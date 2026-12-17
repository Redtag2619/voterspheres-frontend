import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {enterprisePipelineDestination,ENTERPRISE_PIPELINE_PATH} from '../src/lib/enterprisePipelineNavigation.js';
import {PERMISSIONS,ALL_PERMISSIONS} from '../src/lib/permissions.js';
test('pipeline destination uses the existing protected admin route for platform operators',()=>{
 assert.equal(ENTERPRISE_PIPELINE_PATH,'/admin/enterprise-leads');
 for(const role of ['platform_admin','super_admin','platform_operator'])assert.equal(enterprisePipelineDestination({role}),ENTERPRISE_PIPELINE_PATH);
});
test('client admins and ordinary users never receive the platform action even with stale broad permissions',()=>{
 for(const role of ['admin','firm_admin','owner','analyst','strategist','user','unknown',''])assert.equal(enterprisePipelineDestination({role,permissions:ALL_PERMISSIONS}),null);
 assert.equal(enterprisePipelineDestination(null),null);
});
test('platform role must also have the existing lead-management permission',()=>{
 assert.equal(enterprisePipelineDestination({role:'platform_admin',permissions:[PERMISSIONS.VIEW_DASHBOARD]}),null);
 assert.equal(enterprisePipelineDestination({role:'platform_admin',permissions:[PERMISSIONS.VIEW_ENTERPRISE_LEADS]}),ENTERPRISE_PIPELINE_PATH);
});
test('both Billing actions use the guarded link and its destination is a registered route',()=>{
 const billing=fs.readFileSync(new URL('../src/pages/Billing.jsx',import.meta.url),'utf8');
 assert.equal((billing.match(/<EnterprisePipelineLink\b/g)||[]).length,2);
 assert.doesNotMatch(billing,/to=["']\/enterprise-leads["']/);
 const app=fs.readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');assert.match(app,/<Route path="\/admin\/enterprise-leads"/);
});
