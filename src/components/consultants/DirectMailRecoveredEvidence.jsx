import {evidenceForDirectoryRow,evidenceMoney,evidenceImageUrl,evidenceZip} from '../../lib/directMailRecoveredEvidence.js';
function ImageLink({number,label}){const href=evidenceImageUrl(number);return <div>{label}: {href?<a href={href} target="_blank" rel="noreferrer">{number}</a>:<span>Not available</span>}</div>;}
export default function DirectMailRecoveredEvidence({row}){
 const evidence=evidenceForDirectoryRow(row);
 if(!evidence)return <small>Recovered FEC evidence has not been published for this listing. Missing evidence is not a verified zero.</small>;
 return <details style={{borderTop:'1px solid rgba(148,163,184,.25)',paddingTop:12}}>
  <summary style={{cursor:'pointer',fontWeight:800}}>Recovered FEC Evidence · 3 observed payment records</summary>
  <div style={{display:'grid',gap:12,marginTop:12}}>
   <div className="vs-banner" style={{padding:12,lineHeight:1.6}}>
    <strong>Limited historical snapshot · Identity and filing review pending</strong>
    <div>{evidence.scope}</div><div>Recovered: {evidence.recovered_at}</div>
    <div>{evidence.note}</div>
   </div>
   {evidence.payments.map(payment=><section key={payment.sub_id} className="vs-card-muted" style={{padding:14,minWidth:0,overflowWrap:'anywhere',display:'grid',gap:8}}>
    <h4 style={{margin:0}}>{payment.date} · {evidenceMoney(payment.amount)}</h4>
    <div><strong>Committee:</strong> {payment.committee_name} · {payment.committee_id}</div>
    <div><strong>Stored candidate association:</strong> {payment.candidate.name} · {payment.candidate.fec_id} · {payment.candidate.cycle}</div>
    <small>{payment.candidate.authorization_status}. This does not establish a current client relationship.</small>
    <div><strong>Recipient:</strong> {payment.recipient.name}</div>
    <div>{[payment.recipient.street_1,payment.recipient.street_2,payment.recipient.city,payment.recipient.state,evidenceZip(payment.recipient.zip)].filter(Boolean).join(', ')}</div>
    {!payment.recipient.street_1?<small>Street address not returned by the provider.</small>:null}
    <div>Transaction ID: {payment.transaction_id}</div><div>Sub-ID: {payment.sub_id}</div>
    <div>Filing number: {payment.file_number} · Report: {payment.report_type}</div>
    <ImageLink number={payment.stored_image_number} label="Stored filing image" />
    <ImageLink number={payment.recovered_image_number} label="Recovered filing image" />
    <div>{payment.stored_image_number!==payment.recovered_image_number?'Image reference changed; filing-version review required.':'Image reference agrees; filing-version review remains pending.'}</div>
    <div>Returned amendment fields: {payment.amendment_indicator??'Not reported'} / {payment.amendment_indicator_desc??'Not reported'}</div>
    <small>{evidence.filing_review_status}. These fields do not certify filing finality.</small>
    <div>Memo subtotal: {payment.memoed_subtotal==null?'Not reported':String(payment.memoed_subtotal)} · Memoed: {payment.memoed==null?'Not reported':String(payment.memoed)}</div>
    <div>{payment.disbursement_description}</div>
   </section>)}
  </div>
 </details>;
}
