import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../../services/api';
import SectionCard from '../ui/SectionCard';
export default function LinkedOpportunityList(){
  const [data,setData]=useState(null),[error,setError]=useState(''),[reload,setReload]=useState(0);
  useEffect(()=>{let active=true;setError('');setData(null);
    api.get('/revenue-pipeline/opportunities').then(({data})=>{if(active)setData(data);}).catch(e=>{if(active)setError(e.response?.data?.error||'Linked opportunities unavailable.');});
    return()=>{active=false;};
  },[reload]);
  return <SectionCard title="Research-linked opportunities" subtitle="Create an opportunity from a candidate, consultant, directory firm or stored vendor record." right={<button type="button" onClick={()=>setReload(n=>n+1)}>Refresh opportunities</button>}>
    {error?<p role="alert">{error}</p>:!data?<p role="status">Loading opportunities...</p>:<>
      {!data.opportunities.length?<p>No research-linked opportunities yet.</p>:<ul style={{paddingLeft:20}}>{data.opportunities.map(row=><li key={row.id} style={{marginBottom:12,overflowWrap:'anywhere'}}><Link to={'/revenue-pipeline/opportunities/'+row.id}>{row.title}</Link> · {row.stage} · {row.first_name||row.last_name?[row.first_name,row.last_name].filter(Boolean).join(' '):'Owner #'+row.owner_user_id}<div>{row.next_step||'Add a next step in the opportunity.'}</div></li>)}</ul>}
      {data.has_more?<p>Showing the latest 250 linked opportunities. Existing deals also remain in the pipeline below.</p>:null}
    </>}
  </SectionCard>;
}
