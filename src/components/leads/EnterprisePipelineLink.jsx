import {Link} from 'react-router-dom';
import {useAuth} from '../../context/AuthContext.jsx';
import {enterprisePipelineDestination} from '../../lib/enterprisePipelineNavigation.js';
export default function EnterprisePipelineLink({children,...props}){
 const {user,loading}=useAuth();
 const destination=loading?null:enterprisePipelineDestination(user);
 return destination?<Link {...props} to={destination}>{children}</Link>:null;
}
