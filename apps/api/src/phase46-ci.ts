import "dotenv/config";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {eq} from "drizzle-orm";
import {db,pool} from "./db";
import {user,customerIdentity,tenantMembership,platformAdmin,provisionedAccount} from "./schema";
import {legacyFixtureMode} from "./restaurant-provisioning-policy";
if(!legacyFixtureMode())throw new Error("Phase 46 tests require isolated disposable CI database.");
const root=process.env.E2E_API_URL??"http://localhost:4000";
const email="p46-"+randomUUID()+"@example.test",username="p46_"+randomUUID().replace(/-/g,"").slice(0,20);
const password="Phase46PrivatePassword_2026!";
async function req(path:string,method="GET",body?:unknown,cookie?:string){
 return fetch(root+path,{method,headers:{"Content-Type":"application/json",Origin:"http://localhost:3000",...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
}
async function main(){
 const data={name:"Customer CI",username,email,password};
 assert.equal((await req("/api/customer/register","POST",{...data,role:"waiter"})).status,400);
 assert.equal((await req("/api/customer/register","POST",data)).status,201);
 assert.equal((await req("/api/customer/register","POST",data)).status,409);
 const [person]=await db.select().from(user).where(eq(user.email,email));
 assert.ok(person);assert.equal(person.emailVerified,false);
 assert.equal((await db.select().from(customerIdentity).where(eq(customerIdentity.userId,person.id))).length,1);
 assert.equal((await db.select().from(tenantMembership).where(eq(tenantMembership.userId,person.id))).length,0);
 assert.equal((await db.select().from(platformAdmin).where(eq(platformAdmin.userId,person.id))).length,0);
 assert.equal((await db.select().from(provisionedAccount).where(eq(provisionedAccount.userId,person.id))).length,0);
 assert.equal((await req("/api/customer/me")).status,401);
 const unverified=await req("/api/auth/sign-in/email","POST",{email,password});
 assert.equal(unverified.status,403,"Unverified customer must not sign in");
 // Simulate verified mailbox ownership in isolated CI only, never in production.
 await db.update(user).set({emailVerified:true}).where(eq(user.id,person.id));
 const login=await req("/api/auth/sign-in/email","POST",{email,password});
 assert.equal(login.status,200);
 const cookie=login.headers.getSetCookie().map(v=>v.split(";")[0]).join("; ");
 assert.ok(cookie);
 const me=await req("/api/customer/me","GET",undefined,cookie);assert.equal(me.status,200);
 assert.equal((await me.json()).role,"customer");
 for(const route of ["/api/context","/api/tenant/staff","/api/platform/restaurants","/api/guest/staff/visits"]){
  assert.equal((await req(route,"GET",undefined,cookie)).status,403,route);
 }
 assert.equal((await req("/api/restaurant-access/bind","POST",{restaurant:"demo-restaurant"},cookie)).status,403);
 assert.equal((await req("/api/restaurant-access/activate","POST",{username:"illegal",currentPassword:password,newPassword:"AnotherPassword123!"},cookie)).status,403);
 assert.equal((await req("/api/tenant/provisioning/employees","POST",{name:"Bad",username:"bad_staff",role:"waiter"},cookie)).status,403);
 const staff=await req("/api/auth/sign-in/email","POST",{email:process.env.DEMO_PLATFORM_EMAIL,password:process.env.DEMO_PASSWORD});
 assert.equal(staff.status,200);
 const staffCookie=staff.headers.getSetCookie().map(v=>v.split(";")[0]).join("; ");
 assert.equal((await req("/api/customer/me","GET",undefined,staffCookie)).status,403);
 console.info("PASS P46: customer registration, no employee grants, verification gate, real session and privilege denial.");
}
main().then(()=>pool.end()).catch(async error=>{console.error(error);await pool.end();process.exitCode=1;});
