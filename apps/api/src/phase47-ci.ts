import "dotenv/config";
import assert from "node:assert/strict";
import {db,pool} from "./db";
import {tenant,restaurantPublicProfile} from "./schema";
import {eq} from "drizzle-orm";
import {legacyFixtureMode} from "./restaurant-provisioning-policy";
import {emptyDirectoryProfile} from "@dineflow/shared";
if(!legacyFixtureMode())throw new Error("Disposable CI database required");
const root=process.env.E2E_API_URL??"http://localhost:4000";
async function req(path:string,method="GET",body?:unknown,cookie?:string){return fetch(root+path,{method,headers:{"Content-Type":"application/json",Origin:"http://localhost:3000",...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});}
async function login(email:string){for(let i=0;i<6;i++){const r=await req("/api/auth/sign-in/email","POST",{email,password:process.env.DEMO_PASSWORD});if(r.status===429){await new Promise(r=>setTimeout(r,11000));continue;}assert.equal(r.status,200);return r.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ");}throw Error("Login throttled");}
async function main(){
 const [org]=await db.select().from(tenant).where(eq(tenant.slug,"demo-restaurant")).limit(1);assert.ok(org);
 const url="/api/public/restaurants/"+org.slug;
 assert.equal((await req(url)).status,404);
 const owner=await login("owner-ci@example.test"),waiter=await login("waiter-ci@example.test"),admin=await login("platform-ci@example.test");
 const profile={...emptyDirectoryProfile,published:true,province:"Kabul",city:"Kabul",address:"Public city center",cuisine:"afghan",description:{en:"Test restaurant"},hours:[{day:0,open:"09:00",close:"23:00"}]};
 assert.equal((await req("/api/tenant/public-profile","PUT",profile)).status,401);
 assert.equal((await req("/api/tenant/public-profile","PUT",profile,waiter)).status,403);
 assert.equal((await req("/api/tenant/public-profile","PUT",{...profile,featured:true},owner)).status,400);
 const saved=await req("/api/tenant/public-profile","PUT",profile,owner);assert.equal(saved.status,200,await saved.clone().text());
 const detail=await req(url);assert.equal(detail.status,200);const body=await detail.json();assert.equal(body.address,profile.address);assert.ok(!("tenantId" in body)&&!("phone" in body)&&!("email" in body));
 const listing=await req("/api/public/restaurants?province=Kabul&cuisine=afghan&limit=1");assert.equal(listing.status,200);assert.equal((await listing.json()).restaurants.length,1);
 assert.equal((await req("/api/public/restaurants?limit=51")).status,400);
 assert.equal((await req("/api/platform/directory-featured/"+org.slug,"PUT",{featured:true},owner)).status,403);
 assert.equal((await req("/api/platform/directory-featured/"+org.slug,"PUT",{featured:true},admin)).status,200);
 assert.equal((await (await req(url)).json()).featured,true);
 await db.update(tenant).set({status:"suspended"}).where(eq(tenant.id,org.id));assert.equal((await req(url)).status,404);
 await db.update(tenant).set({status:org.status}).where(eq(tenant.id,org.id));
 assert.equal((await req("/api/tenant/public-profile","PUT",{...profile,published:false},owner)).status,200);
 assert.equal((await req(url)).status,404);
 await db.delete(restaurantPublicProfile).where(eq(restaurantPublicProfile.tenantId,org.id));
 console.info("PASS P47: public opt-in directory, owner access, filter bounds, featured moderation, suspension and unpublish");
}
main().then(()=>pool.end()).catch(async e=>{console.error(e);await pool.end();process.exitCode=1;});
