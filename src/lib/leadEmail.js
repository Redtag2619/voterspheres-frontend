export function leadEmailDraft(lead={}){
 lead=lead&&typeof lead==='object'?lead:{};
 const name=String(lead.full_name||lead.contact_name||'there');
 return {subject:'Your VoterSpheres demonstration',body:`Hello ${name},\n\nThank you for your interest in VoterSpheres. What day and time would work for a demonstration?\n\nReply to this email and we can arrange the details.\n\nVoterSpheres`};
}
export function leadEmailOutcome(data){
 if(data?.ok===false)throw Error(data.error||'The email request failed.');
 const status=data?.email_status;
 if(!['pending','accepted','failed','unknown','unknown_reviewed'].includes(status))throw Error('Email acceptance was not confirmed. Refresh email history before trying again.');
 if(status==='accepted')return 'Postmark accepted this email for sending. Inbox delivery is not yet confirmed.';
 if(status==='failed')return `Postmark did not accept this email${data.error_code?' ('+data.error_code+')':''}. Review the sender configuration and Postmark activity.`;
 if(status==='pending')return 'This email request is in progress. Refresh its status before sending again.';
 if(status==='unknown_reviewed')return 'This uncertain attempt was reviewed manually. Delivery is not confirmed.';
 return 'The sending outcome is uncertain. Check Postmark activity before sending again.';
}
export const emailAttemptLabel=status=>({pending:'In progress',accepted:'Accepted by Postmark; delivery unconfirmed',failed:'Not accepted',unknown:'Outcome uncertain',unknown_reviewed:'Uncertain outcome reviewed manually'})[status]||'Unknown status';
