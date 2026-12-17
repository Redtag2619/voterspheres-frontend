import {vendorContactLinks} from '../../lib/vendorContactLinks.js';
export default function VendorContactLinks({vendor}){
 if(vendor?.source==='modeled_baseline')return null;
 const contacts=vendorContactLinks(vendor),missing=['website','email','phone'].filter(type=>!contacts.some(contact=>contact.type===type));
 return <section aria-label="Saved vendor contact details" style={{padding:12,border:'1px solid #ff9636',borderRadius:10,background:'#172033',minWidth:0,overflowWrap:'anywhere'}}>
  <strong style={{display:'block',color:'#ffb268',marginBottom:8}}>Saved contact details</strong>
  <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{contacts.map(contact=><div key={contact.type} style={{minWidth:0,maxWidth:'100%'}}>
   {contact.href?<a href={contact.href} target={contact.type==='website'?'_blank':undefined} rel={contact.type==='website'?'noopener noreferrer':undefined} aria-label={`${contact.label}: ${contact.value}`} style={{display:'inline-block',padding:'9px 12px',borderRadius:7,border:'1px solid #ff9636',background:contact.type==='website'?'#ff9636':'#22334d',color:contact.type==='website'?'#101827':'#ffffff',fontWeight:750,textDecoration:'underline',textUnderlineOffset:3,overflowWrap:'anywhere',maxWidth:'100%',boxSizing:'border-box'}}>{contact.label}: {contact.value}</a>:<span style={{color:'#f8fafc'}}>{contact.label}: {contact.value} <small>(saved value; link unavailable)</small></span>}
  </div>)}</div>
  {missing.length?<small style={{display:'block',color:'#d1d9e5',marginTop:8}}>Not saved: {missing.join(', ')}.</small>:null}
  <small style={{display:'block',color:'#d1d9e5',marginTop:8}}>From this saved source record. Contact accuracy has not been independently checked here.</small>
 </section>;
}
