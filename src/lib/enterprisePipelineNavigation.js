import {isPlatformOperator} from './adminAccess.js';
import {hasPermission,PERMISSIONS} from './permissions.js';
export const ENTERPRISE_PIPELINE_PATH='/admin/enterprise-leads';
export function enterprisePipelineDestination(user){
 return isPlatformOperator(user)&&hasPermission(user,PERMISSIONS.VIEW_ENTERPRISE_LEADS)?ENTERPRISE_PIPELINE_PATH:null;
}
