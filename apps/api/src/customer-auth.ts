import {Router} from "express";
import {randomUUID} from "node:crypto";
import {eq} from "drizzle-orm";
import {hashPassword} from "better-auth/crypto";
import {fromNodeHeaders} from "better-auth/node";
import {auth} from "./auth";
import {db} from "./db";
import {account,customerIdentity,user,tenantMembership,platformAdmin,provisionedAccount} from "./schema";
import {validateCustomerRegistration} from "./customer-auth-policy";
import {publicWebURL} from "./email";
import {createIpRateLimiter} from "./production-hardening";

export const customerAuthRouter=Router();
customerAuthRouter.post("/register",createIpRateLimiter(5,60000),async(req,res)=>{
 const input=validateCustomerRegistration(req.body);
 if(!input){res.status(400).json({code:"INVALID_REGISTRATION"});return;}
 const id=randomUUID();
 try{
  const password=await hashPassword(input.password);
  await db.transaction(async tx=>{
   await tx.insert(user).values({id,name:input.name,email:input.email,username:input.username,emailVerified:false});
   await tx.insert(account).values({id:randomUUID(),userId:id,accountId:id,providerId:"credential",password});
   await tx.insert(customerIdentity).values({userId:id});
  });
 }catch(error){
  const e=error as {code?:string;cause?:{code?:string}};
  res.status(e.code==="23505"||e.cause?.code==="23505"?409:503).json({code:"REGISTRATION_UNAVAILABLE"});return;
 }
 try{
  await auth.api.sendVerificationEmail({body:{email:input.email,callbackURL:publicWebURL("/customer")}});
  res.status(201).json({verificationRequired:true});
 }catch{
  // Account remains unverified and may use the existing resend-verification flow.
  res.status(201).json({verificationRequired:true,deliveryPending:true});
 }
});
customerAuthRouter.get("/me",async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 try{
  const identity=await auth.api.getSession({headers:fromNodeHeaders(req.headers)});
  if(!identity){res.status(401).json({code:"UNAUTHENTICATED"});return;}
  const id=identity.user.id;
  const [customers,members,admins,issued]=await Promise.all([
   db.select().from(customerIdentity).where(eq(customerIdentity.userId,id)).limit(1),
   db.select().from(tenantMembership).where(eq(tenantMembership.userId,id)).limit(1),
   db.select().from(platformAdmin).where(eq(platformAdmin.userId,id)).limit(1),
   db.select().from(provisionedAccount).where(eq(provisionedAccount.userId,id)).limit(1)
  ]);
  if(!identity.user.emailVerified||!customers.length||members.length||admins.length||issued.length){
   res.status(403).json({code:"CUSTOMER_ACCESS_DENIED"});return;
  }
  res.json({role:"customer",user:{id,name:identity.user.name,email:identity.user.email}});
 }catch{res.status(503).json({code:"SERVICE_UNAVAILABLE"});}
});
