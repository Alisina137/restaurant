import {Router,type Request,type Response,type NextFunction} from "express";
import {fromNodeHeaders} from "better-auth/node";
import {hashPassword,verifyPassword} from "better-auth/crypto";
import {restaurantLoginUsername,allowsWorkspace} from "@dineflow/shared";
import {and,eq,sql} from "drizzle-orm";
import {randomBytes,randomUUID} from "node:crypto";
import {auth} from "./auth";
import {contextFor} from "./context";
import {legacyFixtureMode} from "./restaurant-provisioning-policy";
import {db} from "./db";
import {assertCapacity} from "./phase12-entitlements";
import {account,auditEvent,location,platformAdmin,provisionedAccount,
 restaurantSession,restaurantSetting,session,tenant,tenantMembership,customerIdentity,
 tenantTrial,tenantSubscription,user,userPreference} from "./schema";

/**
 * A restaurant code is a locator only, never an authorization grant.
 * Each provisioned credential is globally unique and bound to exactly one
 * tenant; user-visible usernames may repeat in different restaurants.
 */
export const scopedUsername=restaurantLoginUsername;
function str(value:unknown,max=100){return typeof value==="string"?value.trim().slice(0,max+1):"";}
function failure(res:Response,status:number,code:string,message:string){
 res.setHeader("Cache-Control","no-store");res.status(status).json({code,message});
}
function endpoint(fn:(req:Request,res:Response)=>Promise<void>){
 return (req:Request,res:Response)=>{void fn(req,res).catch((error:unknown)=>{
  // Do not log temporary passwords, request bodies, cookies or unique aliases.
  const code=(error as {code?:string;cause?:{code?:string}})?.code;
  const cause=(error as {code?:string;cause?:{code?:string}})?.cause?.code;
  if(code==="23505"||cause==="23505"){failure(res,409,"ALREADY_EXISTS","Restaurant or username is unavailable.");return;}
  if(!res.headersSent)failure(res,503,"SERVICE_UNAVAILABLE","Could not complete the secure action. Try again.");
 });};
}
async function identity(req:Request){
 return auth.api.getSession({headers:fromNodeHeaders(req.headers)});
}
const secureReply=(res:Response,data:unknown,status=200)=>{
 res.setHeader("Cache-Control","no-store");res.setHeader("Pragma","no-cache");
 res.status(status).json(data);
};
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
async function createAccount(tx:Tx,{tenantId,slug,name,username,role}:{
 tenantId:string;slug:string;name:string;username:string;
 role:"owner"|"manager"|"cashier"|"waiter"|"kitchen";
}){
 const id=randomUUID();
 const temporaryPassword=randomBytes(24).toString("base64url");
 const normalized=scopedUsername(slug,username);
 const password=await hashPassword(temporaryPassword);
 // Internal synthetic addresses are NOT recovery mailboxes. No external email
 // is marked verified or sent to. Owner resets must provision replacement
 // credentials under an authorized support/recovery policy.
 const email=id+"@provisioned.dineflow.invalid";
 await tx.insert(user).values({id,name,email,username:normalized,emailVerified:true});
 await tx.insert(account).values({id:randomUUID(),accountId:id,providerId:"credential",
  userId:id,password});
 await tx.insert(tenantMembership).values({id:randomUUID(),tenantId,userId:id,role});
 await tx.insert(provisionedAccount).values({userId:id,tenantId,
  initialUsername:normalized,rotationRequired:true});
 await tx.insert(userPreference).values({userId:id,activeTenantId:tenantId});
 return {username,temporaryPassword,requiresActivation:true};
}

/** Regenerate one-time credentials for an already provisioned account.
 * A reset revokes every previous session and forces BOTH fields to be changed
 * again. Original restaurant membership, role and financial records survive.
 */
async function resetAccount(tx:Tx,target:{userId:string;tenantId:string;slug:string},
 actorId:string){
 await tx.execute(sql`SELECT user_id FROM provisioned_accounts WHERE user_id=${target.userId} FOR UPDATE`);
 const [record]=await tx.select().from(provisionedAccount)
  .where(and(eq(provisionedAccount.userId,target.userId),
   eq(provisionedAccount.tenantId,target.tenantId))).limit(1);
 if(!record)return null;
 const alias="reset_"+randomBytes(7).toString("hex");
 const qualified=scopedUsername(target.slug,alias);
 const temporaryPassword=randomBytes(24).toString("base64url");
 const password=await hashPassword(temporaryPassword);
 await tx.update(user).set({username:qualified,updatedAt:new Date()})
  .where(eq(user.id,target.userId));
 await tx.update(account).set({password,updatedAt:new Date()})
  .where(and(eq(account.userId,target.userId),eq(account.providerId,"credential")));
 await tx.update(provisionedAccount).set({initialUsername:qualified,
  rotationRequired:true,rotatedAt:null,temporaryExpiresAt:new Date(Date.now()+7*86400000)})
  .where(eq(provisionedAccount.userId,target.userId));
 await tx.delete(session).where(eq(session.userId,target.userId));
 await tx.insert(auditEvent).values({id:randomUUID(),tenantId:target.tenantId,userId:actorId,
  action:"account.one_time_credentials_reissued",details:{accountUserId:target.userId}});
 return {username:alias,temporaryPassword,requiresActivation:true};
}

export const platformProvisioningRouter=Router();
/** Only an existing explicitly bootstrapped platform admin can create owners. */
platformProvisioningRouter.post("/restaurants",endpoint(async(req,res)=>{
 const caller=await identity(req);
 if(!caller){failure(res,401,"UNAUTHENTICATED","Sign in as platform administrator.");return;}
 const [platform]=await db.select({id:platformAdmin.userId}).from(platformAdmin)
  .where(eq(platformAdmin.userId,caller.user.id)).limit(1);
 if(!platform){failure(res,403,"ACCESS_DENIED","Platform administrator required.");return;}
 const slug=str(req.body?.slug,48).toLowerCase(),name=str(req.body?.name,100),
  city=str(req.body?.city,80),locationName=str(req.body?.locationName,80),
  ownerName=str(req.body?.ownerName,80),ownerUsername=str(req.body?.ownerUsername,30).toLowerCase();
 if(name.length<2||city.length<2||locationName.length<2||ownerName.length<2||
  name.length>100||city.length>80||locationName.length>80||ownerName.length>80){
  failure(res,400,"INVALID_RESTAURANT","Restaurant and owner details are required.");return;
 }
 try{scopedUsername(slug,ownerUsername);}catch{
  failure(res,400,"INVALID_IDENTITY","Use a valid restaurant code and owner username.");return;
 }
 const tenantId=randomUUID(),branchId=randomUUID();
 const trialDays=Math.min(90,Math.max(1,Number(process.env.TRIAL_DAYS)||14));
 const expiresAt=new Date(Date.now()+trialDays*86400000);
 const credentials=await db.transaction(async(tx)=>{
  await tx.insert(tenant).values({id:tenantId,slug,name,status:"trial"});
  await tx.insert(location).values({id:branchId,tenantId,name:locationName,city});
  await tx.insert(restaurantSetting).values({tenantId});
  await tx.insert(tenantTrial).values({tenantId,expiresAt});
  await tx.insert(tenantSubscription).values({tenantId,planId:"starter-v1",
   status:"trial",trialEndsAt:expiresAt});
  const first=await createAccount(tx,{tenantId,slug,name:ownerName,username:ownerUsername,role:"owner"});
  await tx.insert(auditEvent).values({id:randomUUID(),userId:caller.user.id,tenantId,
   action:"restaurant.provisioned_by_platform",details:{locationId:branchId}});
  return first;
 });
 secureReply(res,{restaurant:{id:tenantId,slug,name},owner:credentials},201);
}));

// Platform operator can recover an assigned restaurant owner; no ordinary
// restaurant employee can reset another owner's account or change its role.
platformProvisioningRouter.post("/restaurants/:id/owner-reset",endpoint(async(req,res)=>{
 const caller=await identity(req);
 if(!caller){failure(res,401,"UNAUTHENTICATED","Sign in first.");return;}
 const [admin]=await db.select({id:platformAdmin.userId}).from(platformAdmin)
  .where(eq(platformAdmin.userId,caller.user.id)).limit(1);
 if(!admin){failure(res,403,"ACCESS_DENIED","Platform administrator required.");return;}
 const tenantId=str(req.params.id,100);
 const [org]=await db.select({slug:tenant.slug}).from(tenant)
  .where(eq(tenant.id,tenantId)).limit(1);
 if(!org){failure(res,404,"NOT_FOUND","Restaurant unavailable.");return;}
 const result=await db.transaction(async tx=>{
  const [owner]=await tx.select({userId:tenantMembership.userId})
   .from(tenantMembership)
   .where(and(eq(tenantMembership.tenantId,tenantId),
    eq(tenantMembership.role,"owner"),eq(tenantMembership.status,"active"))).limit(1);
  if(!owner)return null;
  return resetAccount(tx,{userId:owner.userId,tenantId,slug:org.slug},caller.user.id);
 });
 if(!result){failure(res,409,"ACCOUNT_NOT_PROVISIONED",
  "This owner has no provisioned credentials. Use a separately authorized legacy recovery process.");return;}
 secureReply(res,{restaurant:org.slug,owner:result});
}));

export const staffProvisioningRouter=Router();
/** The restaurant owner provisions staff; managers cannot create accounts. */
staffProvisioningRouter.post("/employees",endpoint(async(req,res)=>{
 const caller=await identity(req);
 if(!caller){failure(res,401,"UNAUTHENTICATED","Sign in first.");return;}
 const ctx=await contextFor({id:caller.user.id,name:caller.user.name,
  email:caller.user.email});
 if(ctx?.role!=="owner"||!ctx.tenantId){
  failure(res,403,"ACCESS_DENIED","Restaurant owner required.");return;
 }
 const activeTenant=ctx.tenantId;
 const [org]=await db.select({slug:tenant.slug,name:tenant.name})
  .from(tenant).where(eq(tenant.id,activeTenant)).limit(1);
 if(!org){failure(res,404,"NOT_FOUND","Restaurant unavailable.");return;}
 const name=str(req.body?.name,80),username=str(req.body?.username,30).toLowerCase();
 const role=req.body?.role as unknown;
 if(name.length<2||name.length>80||!["manager","cashier","kitchen","waiter"].includes(String(role))){
  failure(res,400,"INVALID_EMPLOYEE","Select employee name and permitted role.");return;
 }
 try{scopedUsername(org.slug,username);}catch{
  failure(res,400,"INVALID_IDENTITY","Use a valid username.");return;
 }
 const result=await db.transaction(async(tx)=>{
  await tx.execute((await import("drizzle-orm")).sql`SELECT id FROM tenants WHERE id=${activeTenant} FOR UPDATE`);
  await assertCapacity(tx,activeTenant,"staff");
  const credentials=await createAccount(tx,{tenantId:activeTenant,slug:org.slug,
   name,username,role:role as "manager"|"cashier"|"kitchen"|"waiter"});
  await tx.insert(auditEvent).values({id:randomUUID(),userId:caller.user.id,
   tenantId:activeTenant,action:"staff.account_provisioned",details:{role}});
  return credentials;
 });
 secureReply(res,{restaurant:org.slug,employee:{name,role,...result}},201);
}));

staffProvisioningRouter.post("/employees/:userId/reset",endpoint(async(req,res)=>{
 const caller=await identity(req);
 if(!caller){failure(res,401,"UNAUTHENTICATED","Sign in first.");return;}
 const ctx=await contextFor({id:caller.user.id,name:caller.user.name,email:caller.user.email});
 if(ctx?.role!=="owner"||!ctx.tenantId){
  failure(res,403,"ACCESS_DENIED","Restaurant owner required.");return;
 }
 const tenantId=ctx.tenantId,targetId=str(req.params.userId,100);
 const [org]=await db.select({slug:tenant.slug}).from(tenant)
  .where(eq(tenant.id,tenantId)).limit(1);
 const [member]=await db.select({userId:tenantMembership.userId,role:tenantMembership.role})
  .from(tenantMembership).where(and(eq(tenantMembership.tenantId,tenantId),
   eq(tenantMembership.userId,targetId),eq(tenantMembership.status,"active"))).limit(1);
 if(!org||!member){failure(res,404,"NOT_FOUND","Employee unavailable.");return;}
 if(!["manager","cashier","kitchen","waiter"].includes(member.role)){
  failure(res,403,"ACCESS_DENIED","Only the platform can reset a restaurant owner.");return;
 }
 const result=await db.transaction(tx=>resetAccount(tx,
  {userId:member.userId,tenantId,slug:org.slug},caller.user.id));
 if(!result){failure(res,409,"ACCOUNT_NOT_PROVISIONED",
  "This employee uses historical email authentication; ask an authorized operator for a recovery plan.");return;}
 secureReply(res,{restaurant:org.slug,employee:result});
}));

export const restaurantAccessRouter=Router();
/** Bind the CURRENT server-side session to the requested restaurant. */
restaurantAccessRouter.post("/bind",endpoint(async(req,res)=>{
 const caller=await identity(req);
 if(!caller){failure(res,401,"UNAUTHENTICATED","Sign in first.");return;}
 const slug=str(req.body?.restaurant,48).toLowerCase();
 if(!/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/.test(slug)){
  failure(res,400,"INVALID_RESTAURANT","Enter a valid restaurant code.");return;
 }
 const [matched]=await db.select({tenantId:tenantMembership.tenantId,
  role:tenantMembership.role}).from(tenantMembership)
  .innerJoin(tenant,eq(tenant.id,tenantMembership.tenantId))
  .where(and(eq(tenant.slug,slug),eq(tenantMembership.userId,caller.user.id),
   eq(tenantMembership.status,"active"))).limit(1);
 if(!matched){failure(res,403,"ACCESS_DENIED","Invalid credentials or restaurant.");return;}
 const [issued]=await db.select().from(provisionedAccount)
  .where(eq(provisionedAccount.userId,caller.user.id)).limit(1);
 if(issued?.rotationRequired&&issued.temporaryExpiresAt<=new Date()){
  failure(res,403,"TEMPORARY_CREDENTIAL_EXPIRED","Request new temporary credentials from your restaurant owner.");return;
 }
 if(issued&&issued.tenantId!==matched.tenantId){
  failure(res,403,"ACCESS_DENIED","Invalid credentials or restaurant.");return;
 }
 await db.transaction(async tx=>{
  await tx.insert(restaurantSession).values({sessionId:caller.session.id,
   userId:caller.user.id,tenantId:matched.tenantId})
   .onConflictDoUpdate({target:restaurantSession.sessionId,
    set:{userId:caller.user.id,tenantId:matched.tenantId,createdAt:new Date()}});
  await tx.insert(userPreference).values({userId:caller.user.id,
   activeTenantId:matched.tenantId})
   .onConflictDoUpdate({target:userPreference.userId,
    set:{activeTenantId:matched.tenantId,updatedAt:new Date()}});
 });
 secureReply(res,{bound:true,requiresActivation:issued?.rotationRequired??false});
}));
// This narrowly scoped pre-activation context independently verifies the bound session.
// Surface is a requested workspace, not proof of the client's physical device.
restaurantAccessRouter.get("/activation-context",endpoint(async(req,res)=>{
 const caller=await identity(req);
 if(!caller){failure(res,401,"UNAUTHENTICATED","Sign in first.");return;}
 const surface=req.query.surface;
 if(surface!=="web"&&surface!=="mobile"){failure(res,400,"INVALID_SURFACE","Select a workspace.");return;}
 const ctx=await contextFor({id:caller.user.id,name:caller.user.name,email:caller.user.email});
 if(!ctx||!ctx.tenantId||!allowsWorkspace(ctx.role,surface,"staff")){
  failure(res,403,"ACCESS_DENIED","Use the assigned workspace.");return;
 }
 const [bound]=await db.select().from(restaurantSession).where(and(eq(restaurantSession.sessionId,caller.session.id),eq(restaurantSession.userId,caller.user.id),eq(restaurantSession.tenantId,ctx.tenantId))).limit(1);
 if(!bound){failure(res,428,"RESTAURANT_SELECTION_REQUIRED","Select your assigned restaurant first.");return;}
 const [issued]=await db.select().from(provisionedAccount).where(eq(provisionedAccount.userId,caller.user.id)).limit(1);
 if(issued?.rotationRequired&&issued.temporaryExpiresAt<=new Date()){failure(res,403,"TEMPORARY_CREDENTIAL_EXPIRED","Request new credentials.");return;}
 secureReply(res,{role:ctx.role,user:ctx.user,needsActivation:ctx.needsActivation,defaultRoute:ctx.defaultRoute});
}));
restaurantAccessRouter.post("/activate",endpoint(async(req,res)=>{
 const caller=await identity(req);
 if(!caller){failure(res,401,"UNAUTHENTICATED","Sign in first.");return;}
 const [record]=await db.select().from(provisionedAccount)
  .where(eq(provisionedAccount.userId,caller.user.id)).limit(1);
 const [bound]=await db.select().from(restaurantSession)
  .where(eq(restaurantSession.sessionId,caller.session.id)).limit(1);
 if(!record||!record.rotationRequired||record.temporaryExpiresAt<=new Date()||!bound||bound.tenantId!==record.tenantId){
  failure(res,403,"ACTIVATION_UNAVAILABLE","First select your assigned restaurant.");return;
 }
 const username=str(req.body?.username,30).toLowerCase();
 const currentPassword=req.body?.currentPassword,newPassword=req.body?.newPassword;
 const [org]=await db.select({slug:tenant.slug}).from(tenant)
  .where(eq(tenant.id,record.tenantId)).limit(1);
 let nextUsername="";
 try{nextUsername=scopedUsername(org!.slug,username);}catch{
  failure(res,400,"INVALID_USERNAME","Choose a different valid username.");return;
 }
 if(!org||record.initialUsername===nextUsername||typeof currentPassword!=="string"||
   currentPassword.length>128||typeof newPassword!=="string"||newPassword.length<12||newPassword.length>128||
   currentPassword===newPassword){
  failure(res,400,"INVALID_ACTIVATION","Change both your temporary username and password.");return;
 }
 const [taken]=await db.select({id:user.id}).from(user).where(eq(user.username,nextUsername)).limit(1);
 if(taken){failure(res,409,"USERNAME_TAKEN","Choose another username.");return;}
 const changed=await db.transaction(async tx=>{
  // Serialize activation and owner recovery; recheck session and assignment after obtaining the lock.
  await tx.execute(sql`SELECT user_id FROM provisioned_accounts WHERE user_id=${caller.user.id} FOR UPDATE`);
  const [latest]=await tx.select().from(provisionedAccount).where(eq(provisionedAccount.userId,caller.user.id)).limit(1);
  const [liveSession]=await tx.select().from(session).where(and(eq(session.id,caller.session.id),eq(session.userId,caller.user.id))).limit(1);
  const [binding]=await tx.select().from(restaurantSession).where(and(eq(restaurantSession.sessionId,caller.session.id),eq(restaurantSession.userId,caller.user.id))).limit(1);
  const [membership]=await tx.select().from(tenantMembership).where(and(eq(tenantMembership.userId,caller.user.id),eq(tenantMembership.tenantId,record.tenantId),eq(tenantMembership.status,"active"))).limit(1);
  if(!latest?.rotationRequired||latest.temporaryExpiresAt<=new Date()||latest.initialUsername!==record.initialUsername||latest.tenantId!==record.tenantId||
     !liveSession||liveSession.expiresAt<=new Date()||binding?.tenantId!==latest.tenantId||!membership)return "unavailable" as const;
  const [credential]=await tx.select().from(account).where(and(eq(account.userId,caller.user.id),eq(account.providerId,"credential"))).limit(1);
  if(!credential?.password||!await verifyPassword({hash:credential.password,password:currentPassword}))return "invalid" as const;
  const password=await hashPassword(newPassword);
  await tx.update(account).set({password,updatedAt:new Date()}).where(eq(account.id,credential.id));
  await tx.update(user).set({username:nextUsername,updatedAt:new Date()}).where(eq(user.id,caller.user.id));
  await tx.update(provisionedAccount).set({rotationRequired:false,rotatedAt:new Date()}).where(eq(provisionedAccount.userId,caller.user.id));
  await tx.delete(session).where(eq(session.userId,caller.user.id));
  await tx.insert(auditEvent).values({id:randomUUID(),userId:caller.user.id,tenantId:record.tenantId,
   action:"account.first_credential_rotation",details:{method:"in_person_one_time_provisioning"}});
  return "changed" as const;
 });
 if(changed!=="changed"){failure(res,changed==="invalid"?401:403,changed==="invalid"?"INVALID_PASSWORD":"ACTIVATION_UNAVAILABLE","Activation failed. Check your credentials and sign in again.");return;}
 // Rotation invalidates the original session. Require a fresh login and tenant bind.
 secureReply(res,{activated:true,reauthenticate:true});
}));

/** Session-scoped firewall. Legacy email accounts are allowed during migration;
 * newly provisioned accounts MUST bind and rotate before accessing any business
 * API. Attach this middleware BEFORE all business route mounts. */
export async function enforceRestaurantSession(req:Request,res:Response,next:NextFunction){
 if(req.path==="/health"||req.path==="/health/ready"){next();return;}
 try{
  const caller=await identity(req);
  if(!caller){next();return;}
  const [customer]=await db.select().from(customerIdentity).where(eq(customerIdentity.userId,caller.user.id)).limit(1);
  if(customer){
   if(req.path.startsWith("/guest/")&&!req.path.startsWith("/guest/staff/")){next();return;}
   failure(res,403,"CUSTOMER_ACCESS_DENIED","Use the customer workspace.");return;
  }
  if(req.path==="/context"||req.path==="/restaurant-access/bind"||req.path==="/restaurant-access/activate"||req.path==="/restaurant-access/activation-context"){next();return;}
  const [issued]=await db.select().from(provisionedAccount)
   .where(eq(provisionedAccount.userId,caller.user.id)).limit(1);
  // Preserve historical disposable CI fixtures; in any real deployment,
  // legacy signed-in employees must ALSO bind their session to a restaurant.
  // A valid password alone is insufficient to access a restaurant's data.
  if(!issued&&legacyFixtureMode()){next();return;}
  const ctx=await contextFor({id:caller.user.id,name:caller.user.name,
   email:caller.user.email});
  if(ctx?.role==="platform_admin"){next();return;}
  if(!ctx?.tenantId){next();return;} // original API enforces membership
  const target=issued?.tenantId??ctx.tenantId;
  const [bound]=await db.select().from(restaurantSession)
   .where(and(eq(restaurantSession.sessionId,caller.session.id),
    eq(restaurantSession.userId,caller.user.id),
    eq(restaurantSession.tenantId,target))).limit(1);
  if(!bound){failure(res,428,"RESTAURANT_SELECTION_REQUIRED","Select your assigned restaurant first.");return;}
  if(issued?.rotationRequired){
   failure(res,428,"ACTIVATION_REQUIRED","Change your one-time username and password first.");return;
  }
  next();
 }catch{failure(res,503,"SERVICE_UNAVAILABLE","Restaurant session could not be verified.");}
}
