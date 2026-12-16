import {Link} from 'react-router-dom';
import {useAuth} from '../context/AuthContext.jsx';
import PageShell from '../components/ui/PageShell';
import SectionCard from '../components/ui/SectionCard';
import {journeySteps, journeyAccess} from '../lib/researchOpportunityJourney.js';
import {PERMISSIONS} from '../lib/permissions.js';
import '../components/opportunities/OpportunityJourney.css';

export default function ResearchToOpportunity(){
  const auth=useAuth();
  function action(path,label,permission){
    const access=journeyAccess(auth,{path,permission});
    return access.allowed?<Link to={path}>{label}</Link>:<p>{label}: {access.requirement}</p>;
  }
  return <PageShell eyebrow="Start here" title="Research to Opportunity" description="Find the right prospect, preserve the evidence and keep the next action clear through a confirmed outcome.">
    <SectionCard title="A simple way to work" subtitle="Use the existing research pages and opportunity workspace. Nothing is created until you save.">
      <p>Research → Create opportunity → Assign → Manage → Close</p>
      <p>Open a candidate, consultant or vendor record and use its Create opportunity action. Review the attached information, select an owner and save. You can then return to the same opportunity from Revenue Pipeline.</p>
      <p>Access follows your existing plan and role. Some users can research but cannot manage opportunities. Restricted steps do not change your subscription or permissions.</p>
    </SectionCard>
    <div className="vs-journey-cards">{journeySteps.map((step,index)=><SectionCard key={step.key} title={`${index+1}. ${step.label}`} subtitle={step.description}>
      {step.key==='research'?<>
        {action('/candidates','Research candidates',PERMISSIONS.VIEW_CANDIDATES)}
        {action('/consultants','Research consultants',PERMISSIONS.VIEW_CONSULTANTS)}
        {action('/vendors','Research vendors',PERMISSIONS.VIEW_VENDORS)}
        <p>Check the source, reporting period and coverage before acting. A saved payee name is not proof of a verified company or relationship.</p>
      </>:<>
        {action(step.path,step.key==='assign'?'Open Command Center':'Open Revenue Pipeline',step.permission)}
        <p>{step.key==='create'?'To attach research, start with Create opportunity on the selected research record. This guide does not choose a record for you.':step.key==='assign'?'Set the owner inside the opportunity first. Save a next step, then use Create follow-up task. Open the linked task to maintain its status.':step.key==='manage'?'Use Lead → Prospect → Qualified → Proposal as appropriate. Save notes and next steps. Check for source updates when you return; checking does not imply continuous monitoring.':'Select Won or Lost inside the opportunity only when the outcome is confirmed. Add the reason or agreement in owner notes and save. Closing does not automatically complete tasks or record a payment.'}</p>
      </>}
    </SectionCard>)}</div>
    <SectionCard title="A useful daily routine">
      <p>Open your opportunities, review the next action and latest linked information, complete follow-ups, then save any stage or notes changes. Owner notes stay separate from the imported research.</p>
      {action('/intelligence-reports','Review intelligence reports',PERMISSIONS.VIEW_COMMAND_CENTER)}
      <p>Source information can be limited or unavailable. Missing evidence is not zero activity, and creating an opportunity does not verify the underlying research.</p>
    </SectionCard>
  </PageShell>;
}
