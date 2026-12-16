import {Link, useLocation} from 'react-router-dom';
import {useAuth} from '../../context/AuthContext.jsx';
import {JOURNEY_PATH, journeySteps, journeyAccess, journeyPhase} from '../../lib/researchOpportunityJourney.js';
import './OpportunityJourney.css';

export default function OpportunityJourney(){
  const auth=useAuth(), {pathname}=useLocation();
  const phase=journeyPhase(pathname);
  if ((!phase && pathname!=='/executive-workspace') || !auth.user || auth.loading) return null;
  return <aside className="vs-opportunity-journey" aria-label="Research to opportunity workflow">
    <div className="vs-journey-heading"><strong>Research to Opportunity</strong><Link to={JOURNEY_PATH}>Open the guide</Link></div>
    <ol>{journeySteps.map((step,index)=>{
      const {allowed,requirement}=journeyAccess(auth,step);
      return <li key={step.key} aria-current={phase===step.key?'step':undefined}>{allowed?<Link to={step.path}>{index+1}. {step.label}</Link>:<span title={requirement}>{index+1}. {step.label} · Restricted</span>}</li>;
    })}</ol>
    <p>{journeySteps.find(s=>s.key===phase)?.description || 'Start with research, then create and maintain a source-linked opportunity.'} These steps describe the workflow, not completion.</p>
  </aside>;
}
