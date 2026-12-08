export function evidenceDate(value){
 if(!value)return 'Not reported';
 const raw=String(value);const match=/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(raw);
 if(match){const d=new Date(Date.UTC(Number(match[1]),Number(match[2])-1,Number(match[3])));
 if(d.getUTCFullYear()!==Number(match[1])||d.getUTCMonth()+1!==Number(match[2])||d.getUTCDate()!==Number(match[3]))return 'Not reported';
 return d.toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});}
 const d=new Date(value);return Number.isNaN(d.getTime())?'Not reported':d.toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric'});
}
export function candidateAssociations(row){
 const items=Array.isArray(row.evidence_associations)?row.evidence_associations:[];
 return items.length?items.map(item=>`${item.name||'Candidate'} (${item.fec_candidate_id||`local ${item.candidate_id}`})`).join(' • '):row.candidate_name||'Not linked';
}
