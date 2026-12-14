import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {leadEmailDraft,leadEmailOutcome,emailAttemptLabel} from '../src/lib/leadEmail.js';
test('drafts tolerate null/loading data and populate only editable business text',()=>{
 for(const lead of [null,undefined,{},''])assert.match(leadEmailDraft(lead).body,/Hello there/);
 assert.match(leadEmailDraft({full_name:'Client'}).body,/Hello Client/);assert.equal(leadEmailDraft({full_name:'Client'}).subject,'Your VoterSpheres demonstration');
});
test('accepted status never becomes a delivery claim; failed or legacy responses do not become sent',()=>{
 assert.match(leadEmailOutcome({ok:true,email_status:'accepted'}),/Inbox delivery is not yet confirmed/);
 assert.match(leadEmailOutcome({email_status:'failed',error_code:'POSTMARK_400'}),/did not accept/);assert.match(leadEmailOutcome({email_status:'unknown'}),/uncertain/);assert.match(leadEmailOutcome({email_status:'pending'}),/in progress/);
 assert.throws(()=>leadEmailOutcome({email_sent:true}));assert.throws(()=>leadEmailOutcome({ok:false,email_status:'accepted',error:'Rejected'}),/Rejected/);assert.equal(emailAttemptLabel('accepted'),'Accepted by Postmark; delivery unconfirmed');
});
test('lead page uses site email controls rather than a local mail application and preserves stage/provisioning controls',()=>{
 const s=fs.readFileSync(new URL('../src/pages/EnterpriseLeadsAdmin.jsx',import.meta.url),'utf8');assert.match(s,/<LeadDeliveryActions/);assert(!s.includes('href={leadMailto}'));assert.match(s,/onProvisionWorkspace\(lead\)/);assert.match(s,/onUpdateLead\(lead.id, event.target.value\)/);
 const c=fs.readFileSync(new URL('../src/components/leads/LeadDeliveryActions.jsx',import.meta.url),'utf8');assert.match(c,/crypto.randomUUID/);assert.match(c,/inFlight.current/);assert.match(c,/version.current!==own/);assert(!c.includes('POSTMARK_SERVER_TOKEN'));assert(!c.includes('dangerouslySetInnerHTML'));
});
test('signup link prefill does not inject a token, role, password or client-side approval',()=>{
 const s=fs.readFileSync(new URL('../src/pages/Signup.jsx',import.meta.url),'utf8');assert.match(s,/signupParams.get\("email"\)/);assert.match(s,/signupParams.get\("firm_name"\)/);assert(!s.includes('signupParams.get("role")'));assert(!s.includes('signupParams.get("password")'));assert(!s.includes('signupParams.get("invite_code")'));
});
