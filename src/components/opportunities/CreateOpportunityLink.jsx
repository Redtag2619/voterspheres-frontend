import {Link} from 'react-router-dom';
import {opportunityCreateUrl} from '../../lib/opportunityWorkflow.js';
export default function CreateOpportunityLink({kind,entityKey}) {
  const url=opportunityCreateUrl(kind,entityKey);
  return url?<Link className="vs-button vs-button-secondary" to={url}>Create opportunity</Link>:null;
}
