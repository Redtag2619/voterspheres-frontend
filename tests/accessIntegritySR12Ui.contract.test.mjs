import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {getEntitlementsForPlan,getRouteRule,canAccessRoute} from "../src/lib/entitlements.js";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("Starter basic AI entitlement matches backend catalog and inherits to higher plans",()=>{
 for(const plan of ["starter","pro","enterprise"])assert(getEntitlementsForPlan(plan).includes("basic_ai_briefings"));
 assert(!getEntitlementsForPlan("free").includes("basic_ai_briefings"));
});
test("billing and customer portal admin pages require administration; case variations use same rules",()=>{
 for(const path of ["/billing","/BILLING","/client-portal-admin"]){
  const rule=getRouteRule(path);assert(rule.administratorOnly);
  assert(!canAccessRoute({user:{role:"user"},pathname:path,planTier:"enterprise",entitlementSet:new Set(getEntitlementsForPlan("enterprise"))}));
  assert(canAccessRoute({user:{role:"admin"},pathname:path,planTier:"enterprise"}));
 }
 assert.equal(getRouteRule("/POLITICAL-SIGNALS").entitlement,"political_signals");
});
test("loading state does not mount protected children and cached user alone is insufficient",()=>{
 const guard=read("src/components/EntitlementRouteGuard.jsx"),app=read("src/App.jsx");
 assert.match(guard,/if \(loading\) return <div role="status">/);assert.doesNotMatch(guard,/if \(loading\) return children/);
 assert.equal((app.match(/Boolean\(user && token\)/g)||[]).length,2);
});
test("password recovery never consumes or displays a server-provided manual credential",()=>{
 for(const file of ["src/pages/ForgotPassword.jsx","src/pages/FirmUsersAdmin.jsx"])assert.doesNotMatch(read(file),/response\??\.data\??\.reset_link|res\??\.data\??\.reset_link|resetLink|Manual reset link/i);
 assert.match(read("src/pages/ForgotPassword.jsx"),/Email only/);
});

test("firm administrators receive subscription access, not the platform bypass",()=>{
 for(const role of ["admin","firm_admin"]){
  const user={role};
  for(const planTier of ["free","starter","pro","enterprise"]){
   const access={user,planTier,entitlementSet:new Set(getEntitlementsForPlan(planTier))};
   assert.equal(canAccessRoute({...access,pathname:"/admin/firm-users"}),planTier!=="free");
   assert.equal(canAccessRoute({...access,pathname:"/vendors"}),["pro","enterprise"].includes(planTier));
   assert.equal(canAccessRoute({...access,pathname:"/client-portal-admin"}),planTier==="enterprise");
   assert(!canAccessRoute({...access,pathname:"/admin/beta-access"}));
   assert(canAccessRoute({...access,pathname:"/billing"}));
  }
  assert(!canAccessRoute({user,pathname:"/vendors",planTier:"enterprise",entitlementSet:new Set()}));
 }
 for(const role of ["platform_admin","super_admin"]){
  for(const pathname of ["/vendors","/client-portal-admin","/admin/beta-access"])
   assert(canAccessRoute({user:{role},pathname,planTier:"free",entitlementSet:new Set()}));
 }
 assert(!canAccessRoute({user:{role:"user",user_role:"platform_admin"},pathname:"/vendors",planTier:"starter"}));
 assert(!canAccessRoute({user:{role:"platform_operator"},pathname:"/vendors",planTier:"starter"}));
});
test("runtime capability helpers do not bypass for firm administrators or restore a cached paid plan",()=>{
 const auth=read("src/context/AuthContext.jsx");
 assert.match(auth,/can: \(entitlement\) => platformAdmin \|\|/);
 assert.match(auth,/return platformAdmin \|\| levels\[planTier\]/);
 assert.doesNotMatch(auth,/entitlementState\.plan \|\| user/);
 assert.doesNotMatch(auth,/getEntitlementsForPlan\(fallbackPlan\)/);
 assert.match(auth,/if \(isCurrent\(\)\) setEntitlementState\(EMPTY_ENTITLEMENTS\)/);
 assert.match(auth,/request === entitlementRequest\.current/);
});
