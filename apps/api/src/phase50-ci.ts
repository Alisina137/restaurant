import "dotenv/config";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {hashPassword} from "better-auth/crypto";
import {and,eq,count,inArray} from "drizzle-orm";
import {db,pool} from "./db";
import {tenant,location,user,account,customerIdentity,restaurantPublicProfile,menuCategory,menuItem,onlineOrder,onlineOrderEvent,orderRound} from "./schema";
import {legacyFixtureMode} from "./restaurant-provisioning-policy";
import {emptyDirectoryProfile,type CustomerCartQuote,type OnlineOrder,type OnlineOrderPage} from "@dineflow/shared";
if(!legacyFixtureMode())throw Error("Disposable CI database required");
const root=process.env.E2E_API_URL??"http://localhost:4000",uid=()=>randomUUID();
async function req(path:string,method="GET",body?:unknown,cookie?:string){return fetch(root+path,{method,headers:{"Content-Type":"application/json",Origin:"http://localhost:3000",...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});}
async function login(email:string,password:string){for(let i=0;i<6;i++){const r=await req("/api/auth/sign-in/email","POST",{email,password});if(r.status===429){await new Promise(r=>setTimeout(r,11000));continue;}assert.equal(r.status,200,await r.clone().text());return r.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ");}throw Error("Login throttled");}
async function customer(){const id=uid(),email="p50-"+id+"@example.test",password="Phase50PrivatePassword_2026!";await db.transaction(async tx=>{await tx.insert(user).values({id,name:"Order CI",email,username:"p50_"+id.replace(/-/g,"").slice(0,20),emailVerified:true});await tx.insert(account).values({id:uid(),userId:id,accountId:id,providerId:"credential",password:await hashPassword(password)});await tx.insert(customerIdentity).values({userId:id});});return {id,cookie:await login(email,password)};}
async function main(){
 const [org]=await db.select().from(tenant).where(eq(tenant.slug,"demo-restaurant")).limit(1);assert.ok(org);
 const [loc]=await db.select().from(location).where(eq(location.tenantId,org.id)).orderBy(location.id).limit(1);assert.ok(loc);
 const category=uid(),item=uid(),base="/api/public/restaurants/"+org.slug+"/menu/cart/review",submit="/api/customer/orders/submit/"+org.slug,queue="/api/tenant/online-orders";
 const owner=await login(process.env.DEMO_OWNER_EMAIL!,process.env.DEMO_PASSWORD!),waiter=await login(process.env.DEMO_WAITER_EMAIL!,process.env.DEMO_PASSWORD!),a=await customer(),b=await customer();
 const fixtureProfile={...emptyDirectoryProfile,published:true,province:"Kabul",city:"Kabul",address:"CI address"};
 const [before]=await db.select({n:count()}).from(orderRound).where(eq(orderRound.tenantId,org.id));
 try{
  await db.insert(restaurantPublicProfile).values({tenantId:org.id,...fixtureProfile});
  await db.insert(menuCategory).values({id:category,tenantId:org.id,locationId:loc.id,nameFa:"آزمایش",published:true});
  await db.insert(menuItem).values({id:item,tenantId:org.id,locationId:loc.id,categoryId:category,nameFa:"غذا",nameEn:"Order test",priceMinor:10000,published:true});
  const line={itemId:item,itemVersion:1,quantity:2,note:"CI note",selections:[]},lines=[line];
  async function review(){const r=await req(base,"POST",{lines},a.cookie);assert.equal(r.status,200,await r.clone().text());return r.json() as Promise<CustomerCartQuote>;}
  const disabled=await review();assert.equal(disabled.ordersEnabled,false);assert.equal(disabled.orderToken,undefined);
  assert.equal((await req(queue+"/settings","PUT",{enabled:true},waiter)).status,403);
  assert.equal((await req(queue+"/settings","PUT",{enabled:true},owner)).status,200);
  const first=await review();assert.ok(first.orderToken);assert.equal(first.subtotalMinor,20000);
  assert.equal((await req(submit,"POST",{token:first.orderToken,lines})).status,401);
  assert.equal((await req(submit,"POST",{token:first.orderToken,lines},b.cookie)).status,403);
  assert.equal((await req(submit,"POST",{token:first.orderToken+"x",lines},a.cookie)).status,400);
  assert.equal((await req(submit,"POST",{token:first.orderToken,lines:[{...line,quantity:3}]},a.cookie)).status,409);
  const duplicate=await Promise.all([req(submit,"POST",{token:first.orderToken,lines},a.cookie),req(submit,"POST",{token:first.orderToken,lines},a.cookie)]);
  assert.deepEqual(duplicate.map(r=>r.status).sort(),[200,201]);const [one,two]=await Promise.all(duplicate.map(r=>r.json() as Promise<OnlineOrder>));assert.equal(one!.id,two!.id);assert.equal(one!.status,"submitted");assert.equal(one!.subtotalMinor,20000);
  const order=one!;const [n]=await db.select({n:count()}).from(onlineOrder).where(eq(onlineOrder.customerId,a.id));assert.equal(n?.n,1);
  const mine=await (await req("/api/customer/orders","GET",undefined,a.cookie)).json() as OnlineOrderPage;assert.equal(mine.orders[0]?.id,order.id);
  const theirs=await (await req("/api/customer/orders","GET",undefined,b.cookie)).json() as OnlineOrderPage;assert.equal(theirs.orders.length,0);
  assert.equal((await req("/api/customer/orders/"+order.id+"/cancel","POST",{version:1},b.cookie)).status,409);
  assert.equal((await req(queue,"GET",undefined,waiter)).status,403);
  assert.equal((await req(queue,"GET",undefined,a.cookie)).status,403);
  const listed=await (await req(queue,"GET",undefined,owner)).json() as OnlineOrderPage;assert.ok(listed.orders.some(o=>o.id===order.id));
  assert.equal((await req(queue+"/"+order.id+"/decision","POST",{version:1,status:"accepted"},owner)).status,200);
  assert.equal((await req("/api/customer/orders/"+order.id+"/cancel","POST",{version:1},a.cookie)).status,409);
  assert.equal((await req(queue+"/"+order.id+"/decision","POST",{version:1,status:"rejected"},owner)).status,409);
  const retry=await req(submit,"POST",{token:first.orderToken,lines:[]},a.cookie);assert.equal(retry.status,200);assert.equal((await retry.json()).id,order.id);
  const second=await review();assert.ok(second.orderToken);
  const created=await req(submit,"POST",{token:second.orderToken,lines},a.cookie);assert.equal(created.status,201);const next=await created.json() as OnlineOrder;
  assert.equal((await req("/api/customer/orders/"+next.id+"/cancel","POST",{version:1},a.cookie)).status,200);
  const expired=await review();assert.ok(expired.orderToken);await db.update(menuItem).set({version:2,priceMinor:11000}).where(eq(menuItem.id,item));assert.equal((await req(submit,"POST",{token:expired.orderToken,lines},a.cookie)).status,409);
  const [after]=await db.select({n:count()}).from(orderRound).where(eq(orderRound.tenantId,org.id));assert.equal(after?.n,before?.n);
  const events=await db.select().from(onlineOrderEvent).where(inArray(onlineOrderEvent.orderId,[order.id,next.id]));assert.equal(events.length,4);
  assert.equal((await req(queue+"/settings","PUT",{enabled:false},owner)).status,200);
  console.info("PASS P50: opt-in, signed review, exact prices, idempotent concurrent submission, history, roles, decisions, cancellation, audit and table-order isolation.");
 }finally{
  await db.transaction(async tx=>{
   const rows=await tx.select({id:onlineOrder.id}).from(onlineOrder).where(inArray(onlineOrder.customerId,[a.id,b.id]));
   if(rows.length)await tx.delete(onlineOrderEvent).where(inArray(onlineOrderEvent.orderId,rows.map(x=>x.id)));
   await tx.delete(onlineOrder).where(inArray(onlineOrder.customerId,[a.id,b.id]));
   await tx.delete(menuItem).where(eq(menuItem.id,item));await tx.delete(menuCategory).where(eq(menuCategory.id,category));
   await tx.delete(restaurantPublicProfile).where(eq(restaurantPublicProfile.tenantId,org.id));
  });
 }
}
main().then(()=>pool.end()).catch(async e=>{console.error(e);await pool.end();process.exitCode=1;});
