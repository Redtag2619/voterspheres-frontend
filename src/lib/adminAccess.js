const platformRoles=new Set(['platform_admin','super_admin','platform_operator']);
const firmRoles=new Set(['admin','firm_admin']);
const role=user=>String(user?.role||'').trim().toLowerCase();
export const isPlatformOperator=user=>platformRoles.has(role(user));
export const isFirmManager=user=>isPlatformOperator(user)||firmRoles.has(role(user));
const internal=['/production-hardening','/launch-qa','/launch-readiness','/database-stability','/launch-assets','/launch-data-seeder','/launch-automation','/beta-onboarding'];
export function adminRouteType(value=''){
 let url;try{url=new URL(String(value),'https://www.voterspheres.org');}catch{return 'platform';}
 let path;try{path=decodeURIComponent(url.pathname).toLowerCase().replace(/\/+$/,'')||'/';}catch{return 'platform';}
 if(['/admin/firm-users','/admin/firm-invites'].some(p=>path===p||path.startsWith(p+'/')))return 'firm';
 if(path==='/admin'||path.startsWith('/admin/')||internal.some(p=>path===p||path.startsWith(p+'/'))||(path==='/platform-tour'&&String(url.searchParams.get('mode')||'').toLowerCase()==='admin'))return 'platform';
 return null;
}
export function canAccessAdministration(user,path){const type=adminRouteType(path);return type==='platform'?isPlatformOperator(user):type==='firm'?isFirmManager(user):true;}
export function filterAdministrativePermissions(user,permissions){return permissions.filter(p=>!(['VIEW_CANDIDATE_ADMIN','VIEW_BETA_ACCESS','VIEW_ENTERPRISE_LEADS'].includes(p)&&!isPlatformOperator(user))&&!(['VIEW_FIRM_USERS','VIEW_FIRM_INVITES'].includes(p)&&!isFirmManager(user)));}
