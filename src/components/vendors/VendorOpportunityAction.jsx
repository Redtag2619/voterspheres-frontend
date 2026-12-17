import VendorContactLinks from './VendorContactLinks.jsx';
import {Link} from 'react-router-dom';
import {vendorOpportunityReference} from '../../lib/vendorCardActions.js';
import {opportunityCreateUrl} from '../../lib/opportunityWorkflow.js';
export default function VendorOpportunityAction({vendor,cycle}){
  const ref=vendorOpportunityReference(vendor,cycle),url=ref&&opportunityCreateUrl(ref.kind,ref.key);
  return <div style={{display:'grid',gap:4,minWidth:0}}>
    <VendorContactLinks vendor={vendor}/>
    {url?<Link className="vs-button vs-button-secondary" to={url}>Create opportunity</Link>:<button type="button" className="vs-button vs-button-secondary" disabled>Create opportunity</button>}
    {ref?.kind==='vendor_payee'?<small>Reported payee research lead · identity unresolved</small>:!ref?<small>{vendor?.source==='modeled_baseline'?'Coverage model; no vendor record to attach.':'Source reference unavailable for this card.'}</small>:null}
  </div>;
}
