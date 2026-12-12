import "dotenv/config";
import assert from "node:assert/strict";
import {eq,and} from "drizzle-orm";
import {db,pool} from "./db";
import {provisionedAccount,restaurantSession,tenantMembership,user,account} from "./schema";
import {restaurantLoginUsername} from "@dineflow/shared";
if(process.env.NODE_ENV==="production"||process.env.CI!=="true"||
 !process.env.DATABASE_URL?.includes("@localhost:5432/dineflow_ci"))
 throw new Error("Provisioning integration only runs against disposable CI PostgreSQL.");

const ROOT=process.env.E2E_API_URL??"http://localhost:4000";
const originalPassword=process.env.DEMO_PASSWORD;
if(!originalPassword)throw Error("CI password missing");
const slug="p45-managed-bistro";
async function req(path:string,method="GET",body?:unknown,cookie?:string){
 return fetch(ROOT+path,{method,headers:{"Content-Type":"application/json",
  Origin:"http://localhost:3000",...(cookie?{Cookie:cookie}:{})},
  body:body===undefined?undefined:JSON.stringify(body)});
}
async function loginEmail(email:string,password:string){
 for(let i=0;i<6;i++){
  const r=await req("/api/auth/sign-in/email","POST",{email,password});
  if(r.status===429){await new Promise(resolve=>setTimeout(resolve,11000));continue;}
  assert.equal(r.status,200,"CI login failed for expected role");
  return r.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ");
 }
 throw Error("CI email login throttled");
}
async function loginName(alias:string,password:string){
 for(let i=0;i<6;i++){
  const r=await req("/api/auth/sign-in/username","POST",
   {username:restaurantLoginUsername(slug,alias),password});
  if(r.status===429){await new Promise(resolve=>setTimeout(resolve,11000));continue;}
  assert.equal(r.status,200,"Provisioned username login must work");
  const cookie=r.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ");
  assert.ok(cookie,"Session cookie missing");
  return cookie;
 }
 throw Error("CI username login throttled");
}
async function asJson<T>(r:Response,status:number){assert.equal(r.status,status,await r.clone().text());return r.json() as Promise<T>;}
type Credentials={username:string;temporaryPassword:string;requiresActivation:boolean};
type RestaurantCreation={restaurant:{id:string;slug:string};owner:Credentials};
type EmployeeCreation={restaurant:string;employee:Credentials};
async function main(){
 const platform=await loginEmail("platform-ci@example.test",originalPassword!);
 const oldOwner=await loginEmail("owner-ci@example.test",originalPassword!);
 assert.equal((await req("/api/mobile/context")).status,401);
 assert.equal((await req("/api/mobile/context","GET",undefined,platform)).status,403);
 assert.equal((await req("/api/mobile/context","GET",undefined,oldOwner)).status,403);
 assert.equal((await req("/api/web/context")).status,401);
 assert.equal((await req("/api/web/context","GET",undefined,platform)).status,200);
 assert.equal((await req("/api/web/context","GET",undefined,oldOwner)).status,200);
 assert.equal((await req("/api/restaurant-access/activation-context?surface=web")).status,401);
 const payload={name:"P45 Controlled Bistro",slug,city:"Kabul",
  locationName:"Central",ownerName:"New Account Owner",ownerUsername:"initial_owner"};
 assert.equal((await req("/api/platform/provisioning/restaurants","POST",payload)).status,401);
 assert.equal((await req("/api/platform/provisioning/restaurants","POST",payload,oldOwner)).status,403);
 const initial=await asJson<RestaurantCreation>(
  await req("/api/platform/provisioning/restaurants","POST",payload,platform),201);
 assert.equal(initial.restaurant.slug,slug);
 assert.equal(initial.owner.username,payload.ownerUsername);
 assert.ok(initial.owner.temporaryPassword.length>=20);
 assert.equal(initial.owner.requiresActivation,true);
 const [ownerRow]=await db.select({id:user.id,email:user.email,verified:user.emailVerified})
  .from(user).where(eq(user.username,restaurantLoginUsername(slug,payload.ownerUsername))).limit(1);
 assert.ok(ownerRow?.email.endsWith("@provisioned.dineflow.invalid"));
 assert.equal(ownerRow!.verified,true);
 assert.equal((await req("/api/platform/provisioning/restaurants","POST",payload,platform)).status,409,
  "Cannot register the same restaurant code twice");
 const cookie=await loginName(initial.owner.username,initial.owner.temporaryPassword);
 const wrong=await req("/api/restaurant-access/bind","POST",{restaurant:"demo-restaurant"},cookie);
 assert.equal(wrong.status,403,"Correct password at wrong restaurant must not give access");
 assert.equal((await req("/api/tenant/settings","GET",undefined,cookie)).status,428,
  "A provisioned account cannot call business routes before restaurant selection");
 const before=await asJson<{needsActivation:boolean;defaultRoute:string}>(
  await req("/api/context","GET",undefined,cookie),200);
 assert.equal(before.defaultRoute,"/activate-account");
 assert.equal(before.needsActivation,true);
 assert.equal((await req("/api/web/context","GET",undefined,cookie)).status,428);
 assert.equal((await req("/api/restaurant-access/activation-context?surface=web","GET",undefined,cookie)).status,428);
 const bound=await asJson<{bound:boolean;requiresActivation:boolean}>(
  await req("/api/restaurant-access/bind","POST",{restaurant:slug},cookie),200);
 assert.equal(bound.requiresActivation,true);
 assert.equal((await req("/api/restaurant-access/activation-context?surface=mobile","GET",undefined,cookie)).status,403);
 const ownerActivation=await asJson<{needsActivation:boolean;role:string}>(await req("/api/restaurant-access/activation-context?surface=web","GET",undefined,cookie),200);
 assert.equal(ownerActivation.role,"owner");assert.equal(ownerActivation.needsActivation,true);
 assert.equal((await req("/api/web/context","GET",undefined,cookie)).status,428);
 assert.equal((await req("/api/tenant/settings","GET",undefined,cookie)).status,428,
  "Bound session cannot work until BOTH temporary credentials rotate");
 assert.equal((await req("/api/restaurant-access/activate","POST",{
  username:"owner_work",currentPassword:"wrong temporary password",
  newPassword:"P45secureOwnerNew123456!"},cookie)).status,401);
 await asJson(await req("/api/restaurant-access/activate","POST",{
  username:"owner_work",currentPassword:initial.owner.temporaryPassword,
  newPassword:"P45secureOwnerNew123456!"},cookie),200);
 const [state]=await db.select().from(provisionedAccount).where(eq(provisionedAccount.userId,ownerRow!.id)).limit(1);
 assert.equal(state?.rotationRequired,false);
 assert.ok(state.rotatedAt);
 assert.equal((await req("/api/tenant/staff","GET",undefined,cookie)).status,401,
  "Rotating the password invalidates the original login session");
 const ownerCookie=await loginName("owner_work","P45secureOwnerNew123456!");
 assert.equal((await req("/api/tenant/staff","GET",undefined,ownerCookie)).status,428,
  "New login session must bind, even with a previously activated account");
 await asJson(await req("/api/restaurant-access/bind","POST",{restaurant:slug},ownerCookie),200);
 assert.equal((await req("/api/tenant/staff","GET",undefined,ownerCookie)).status,200);
 const webResponse=await req("/api/web/context","GET",undefined,ownerCookie);
 assert.equal(webResponse.headers.get("cache-control"),"no-store");
 const webIdentity=await asJson<{role:string;tenantId:string}>(webResponse,200);
 assert.equal(webIdentity.role,"owner");assert.equal(webIdentity.tenantId,initial.restaurant.id);
 // P60: every remaining provisioned staff role exercises actual login, binding,
 // credential rotation, web-only access, customer separation and revocation.
 for(const role of ["manager","cashier","kitchen"] as const){
  const username="p60_"+role,finalUsername=username+"_work",password="P60Final_"+role+"_Secure123!";
  const issued=await asJson<EmployeeCreation>(await req("/api/tenant/provisioning/employees","POST",
   {name:"P60 "+role,username,role},ownerCookie),201);
  const temporary=await loginName(username,issued.employee.temporaryPassword);
  assert.equal((await req("/api/web/context","GET",undefined,temporary)).status,428);
  assert.equal((await req("/api/restaurant-access/bind","POST",{restaurant:"demo-restaurant"},temporary)).status,403);
  await asJson(await req("/api/restaurant-access/bind","POST",{restaurant:slug},temporary),200);
  assert.equal((await req("/api/restaurant-access/activation-context?surface=mobile","GET",undefined,temporary)).status,403);
  const activation=await asJson<{role:string;needsActivation:boolean}>(await req("/api/restaurant-access/activation-context?surface=web","GET",undefined,temporary),200);
  assert.equal(activation.role,role);assert.equal(activation.needsActivation,true);
  assert.equal((await req("/api/web/context","GET",undefined,temporary)).status,428);
  await asJson(await req("/api/restaurant-access/activate","POST",{username:finalUsername,currentPassword:issued.employee.temporaryPassword,newPassword:password},temporary),200);
  assert.equal((await req("/api/web/context","GET",undefined,temporary)).status,401);
  const current=await loginName(finalUsername,password);
  assert.equal((await req("/api/web/context","GET",undefined,current)).status,428);
  await asJson(await req("/api/restaurant-access/bind","POST",{restaurant:slug},current),200);
  const response=await req("/api/web/context","GET",undefined,current);
  assert.equal(response.headers.get("cache-control"),"no-store");
  const identity=await asJson<{role:string;tenantId:string}>(response,200);
  assert.equal(identity.role,role);assert.equal(identity.tenantId,initial.restaurant.id);
  assert.equal((await req("/api/mobile/context","GET",undefined,current)).status,403);
  assert.equal((await req("/api/customer/me","GET",undefined,current)).status,403);
  assert.equal((await req("/api/platform/pilots","GET",undefined,current)).status,403);
  assert.equal((await req("/api/tenant/provisioning/employees","POST",{name:"Denied",username:"denied_"+role,role:"waiter"},current)).status,403);
  console.info("PASS P60 provisioned web-only role: "+role);
 }
 // Owner alone issues staff; second tenant and staff must not create employee credentials.
 const employee={name:"Waiter Security Test",username:"initial_waiter",role:"waiter"};
 assert.equal((await req("/api/tenant/provisioning/employees","POST",employee,platform)).status,403);
 const created=await asJson<EmployeeCreation>(
  await req("/api/tenant/provisioning/employees","POST",employee,ownerCookie),201);
 assert.equal(created.restaurant,slug);
 assert.equal(created.employee.username,employee.username);
 assert.ok(created.employee.temporaryPassword.length>=20);
 assert.equal((await req("/api/tenant/provisioning/employees","POST",employee,ownerCookie)).status,409,
  "Duplicate username in the same restaurant is rejected");
 const waiter=await loginName(created.employee.username,created.employee.temporaryPassword);
 assert.equal((await req("/api/restaurant-access/bind","POST",{restaurant:"demo-restaurant"},waiter)).status,403);
 await asJson(await req("/api/restaurant-access/bind","POST",{restaurant:slug},waiter),200);
 assert.equal((await req("/api/tenant/staff","GET",undefined,waiter)).status,428);
 assert.equal((await req("/api/mobile/context","GET",undefined,waiter)).status,428);
 assert.equal((await req("/api/restaurant-access/activation-context?surface=web","GET",undefined,waiter)).status,403);
 assert.equal((await req("/api/restaurant-access/activation-context?surface=mobile","GET",undefined,waiter)).status,200);
 const [waiterBefore]=await db.select().from(user).where(eq(user.username,restaurantLoginUsername(slug,created.employee.username))).limit(1);
 assert.ok(waiterBefore);
 const expiredAt=new Date(Date.now()-1000);
 await db.update(provisionedAccount).set({temporaryExpiresAt:expiredAt}).where(eq(provisionedAccount.userId,waiterBefore.id));
 assert.equal((await req("/api/restaurant-access/bind","POST",{restaurant:slug},waiter)).status,403,"Expired temporary credentials cannot bind");
 assert.equal((await req("/api/restaurant-access/activate","POST",{username:"waiter_work",currentPassword:created.employee.temporaryPassword,newPassword:"P45secureWaiterNew123456!"},waiter)).status,403,"Expired temporary credentials cannot activate");
 await db.update(provisionedAccount).set({temporaryExpiresAt:new Date(Date.now()+3600000)}).where(eq(provisionedAccount.userId,waiterBefore.id));
 const activation=await asJson<{activated:boolean}>(await req("/api/restaurant-access/activate","POST",{
   username:"waiter_work",currentPassword:created.employee.temporaryPassword,
   newPassword:"P45secureWaiterNew123456!"},waiter),200);
 assert.equal(activation.activated,true);
 assert.equal((await req("/api/tenant/settings","GET",undefined,waiter)).status,401,
  "The initial waiter session is revoked during credential rotation");
 const activeWaiter=await loginName("waiter_work","P45secureWaiterNew123456!");
 assert.equal((await req("/api/mobile/context","GET",undefined,activeWaiter)).status,428);
 await asJson(await req("/api/restaurant-access/bind","POST",{restaurant:slug},activeWaiter),200);
 assert.equal((await req("/api/web/context","GET",undefined,activeWaiter)).status,403);
 const mobile=await asJson<{role:string;user:{id:string}}>(await req("/api/mobile/context","GET",undefined,activeWaiter),200);
 assert.equal(mobile.role,"waiter");assert.equal(mobile.user.id,waiterBefore!.id);
 assert.equal((await req("/api/tenant/settings","GET",undefined,activeWaiter)).status,403,
  "Activated waiter is still not a restaurant manager");
 assert.equal((await req("/api/tenant/provisioning/employees","POST",
   {name:"No",username:"illegal_staff",role:"owner"},activeWaiter)).status,403);
 const [accountRecord]=await db.select({id:account.id}).from(account)
  .where(and(eq(account.userId,ownerRow!.id),eq(account.providerId,"credential"))).limit(1);
 assert.ok(accountRecord);
 // Recovery may only be issued by the correct tenant owner. Reset makes old
 // credentials unusable, invalidates all sessions, and requires activation.
 const [waiterIdentity]=await db.select({id:user.id}).from(user)
  .where(eq(user.username,restaurantLoginUsername(slug,"waiter_work"))).limit(1);
 assert.ok(waiterIdentity);
 assert.equal((await req("/api/tenant/provisioning/employees/"+waiterIdentity!.id+"/reset",
   "POST",{},activeWaiter)).status,403);
 assert.equal((await req("/api/tenant/provisioning/employees/"+waiterIdentity!.id+"/reset",
   "POST",{},oldOwner)).status,404,
  "Another restaurant owner cannot reset this tenant's staff");
 const recovered=await asJson<EmployeeCreation>(
   await req("/api/tenant/provisioning/employees/"+waiterIdentity!.id+"/reset",
    "POST",{},ownerCookie),200);
 assert.ok(recovered.employee.username.startsWith("reset_"));
 assert.ok(recovered.employee.temporaryPassword.length>20);
 assert.equal((await req("/api/tenant/settings","GET",undefined,activeWaiter)).status,401,
  "Credential reissue revokes all old sessions");
 const resetWaiter=await loginName(recovered.employee.username,
   recovered.employee.temporaryPassword);
 assert.equal((await req("/api/tenant/settings","GET",undefined,resetWaiter)).status,428);
 await asJson(await req("/api/restaurant-access/bind","POST",{restaurant:slug},resetWaiter),200);
 assert.equal((await req("/api/tenant/settings","GET",undefined,resetWaiter)).status,428,
  "Reset accounts must repeat both temporary credential changes");
 assert.equal((await req("/api/platform/provisioning/restaurants/"+initial.restaurant.id+
  "/owner-reset","POST",{},ownerCookie)).status,403);
 const resetOwner=await asJson<RestaurantCreation>(
  await req("/api/platform/provisioning/restaurants/"+initial.restaurant.id+
   "/owner-reset","POST",{},platform),200);
 assert.ok(resetOwner.owner.username.startsWith("reset_"));
 assert.equal((await req("/api/tenant/staff","GET",undefined,ownerCookie)).status,401,
  "Platform-initiated owner recovery revokes all old owner sessions");

 const activeSessions=await db.select().from(restaurantSession).where(eq(restaurantSession.userId,ownerRow!.id));
 assert.equal(activeSessions.length,0,"Owner recovery must revoke all old restaurant-bound sessions");
 console.info("PASS P45 provisioned security: platform-only restaurant, one-time owner & waiter, scoped role/restaurant, bound sessions, both credentials rotated, legacy preserved.");
}
main().then(async()=>pool.end()).catch(async error=>{console.error(error);await pool.end();process.exitCode=1;});
