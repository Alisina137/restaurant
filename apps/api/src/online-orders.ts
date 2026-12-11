import {Router,type Request} from "express";
import {and,desc,eq,inArray,sql} from "drizzle-orm";
import {fromNodeHeaders} from "better-auth/node";
import {randomUUID} from "node:crypto";
import {auth} from "./auth";
import {db} from "./db";
import {contextFor} from "./context";
import {customerIdentity,tenantMembership,platformAdmin,provisionedAccount,tenant,location,restaurantPublicProfile as profile,onlineOrder,onlineOrderEvent,auditEvent} from "./schema";
import {bodyObject,fail,field,int,route,isRecord} from "./menu-helpers";
import {parseOrder,priceLines} from "./order-core";
import {verifyOrderToken} from "./online-order-token";
import {createIpRateLimiter} from "./production-hardening";
import {CART_LIMIT,nextFulfillment,type FulfillmentStatus} from "@dineflow/shared";
import {parseFulfillment,calculateFulfillment,fulfillmentHash,parseFulfillmentSettings} from "./online-fulfillment";
export async function verifiedCustomer(req:Request){
 const session=await auth.api.getSession({headers:fromNodeHeaders(req.headers)});if(!session)fail(401,"UNAUTHENTICATED","Customer sign in required.");
 const id=session.user.id;
 const [customers,members,admins,issued]=await Promise.all([
  db.select({id:customerIdentity.userId}).from(customerIdentity).where(eq(customerIdentity.userId,id)).limit(1),
  db.select({id:tenantMembership.userId}).from(tenantMembership).where(eq(tenantMembership.userId,id)).limit(1),
  db.select({id:platformAdmin.userId}).from(platformAdmin).where(eq(platformAdmin.userId,id)).limit(1),
  db.select({id:provisionedAccount.userId}).from(provisionedAccount).where(eq(provisionedAccount.userId,id)).limit(1)
 ]);
 if(!session.user.emailVerified||!customers.length||members.length||admins.length||issued.length)fail(403,"CUSTOMER_ACCESS_DENIED","Verified customer required.");
 return id;
}
export async function staff(req:Request,ownerOnly=false){
 const session=await auth.api.getSession({headers:fromNodeHeaders(req.headers)});if(!session)fail(401,"UNAUTHENTICATED","Sign in required.");
 const ctx=await contextFor(session.user);
 if(!ctx||ctx.needsActivation||!ctx.tenantId||!(ownerOnly?["owner"]:["owner","manager"]).includes(ctx.role))fail(403,"ACCESS_DENIED","Restaurant owner or manager required.");
 return {id:session.user.id,tenantId:ctx.tenantId,role:ctx.role};
}
const fields={id:onlineOrder.id,restaurantName:onlineOrder.restaurantName,status:onlineOrder.status,version:onlineOrder.version,currency:onlineOrder.currency,subtotalMinor:onlineOrder.subtotalMinor,lines:onlineOrder.lines,createdAt:onlineOrder.createdAt,updatedAt:onlineOrder.updatedAt,fulfillmentMethod:onlineOrder.fulfillmentMethod,fulfillmentStatus:onlineOrder.fulfillmentStatus,deliveryFeeMinor:onlineOrder.deliveryFeeMinor,totalMinor:onlineOrder.totalMinor,fulfillmentDetails:onlineOrder.fulfillmentDetails};
function publicOrder(row:typeof onlineOrder.$inferSelect){const {id,restaurantName,status,version,currency,subtotalMinor,lines,createdAt,updatedAt,fulfillmentMethod,fulfillmentStatus,deliveryFeeMinor,totalMinor,fulfillmentDetails}=row;return {id,restaurantName,status,version,currency,subtotalMinor,lines,createdAt,updatedAt,fulfillmentMethod,fulfillmentStatus,deliveryFeeMinor,totalMinor,fulfillmentDetails};}
function offset(req:Request){const raw=req.query.offset??"0";if(typeof raw!=="string"||!/^[0-9]{1,5}$/.test(raw)||Number(raw)>10000)fail(400,"INVALID_OFFSET","Invalid page.");return Number(raw);}
export const customerOrdersRouter=Router(),staffOnlineOrdersRouter=Router();
customerOrdersRouter.use(createIpRateLimiter(120));
customerOrdersRouter.post("/submit/:slug",createIpRateLimiter(30),route(async(req,res)=>{
 const customer=await verifiedCustomer(req),slug=field(req.params.slug,48,"Restaurant",3),body=bodyObject(req);
 if(Object.keys(body).some(k=>!["token","lines","fulfillment"].includes(k)))fail(400,"INVALID_CART","Invalid request.");
 const claim=verifyOrderToken(body.token,customer,slug);
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`SET LOCAL lock_timeout = '5s'`);
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${customer+":"+claim.key},0))`);
  const [existing]=await tx.select().from(onlineOrder).where(and(eq(onlineOrder.customerId,customer),eq(onlineOrder.requestKey,claim.key))).limit(1);
  // A retry with the same signed claim can recover a committed order even after review expiry.
  if(existing){if(existing.requestHash!==claim.hash)fail(409,"REVIEW_MISMATCH","Review mismatch.");return {order:publicOrder(existing),replayed:true};}
  if(!claim.fulfillment)fail(409,"REVIEW_EXPIRED","Review with pickup or delivery first.");
  if(claim.exp<Date.now())fail(409,"REVIEW_EXPIRED","Review your cart again.");
  if(!Array.isArray(body.lines)||!body.lines.length||body.lines.length>CART_LIMIT)fail(400,"INVALID_CART","Invalid cart.");
  for(const line of body.lines){if(!isRecord(line)||Object.keys(line).some(k=>!["itemId","itemVersion","quantity","note","selections"].includes(k))||!Array.isArray(line.selections)||line.selections.some(g=>!isRecord(g)||Object.keys(g).some(k=>!["groupId","version","optionIds"].includes(k))))fail(400,"INVALID_CART","Invalid cart fields.");}
  const parsed=parseOrder({idempotencyKey:claim.key,lines:body.lines});if(parsed.hash!==claim.hash)fail(409,"REVIEW_MISMATCH","Cart changed. Review again.");
  const input=parseFulfillment(body.fulfillment);if(fulfillmentHash(input)!==claim.fulfillment.hash)fail(409,"REVIEW_MISMATCH","Fulfillment changed. Review again.");
  const [org]=await tx.select({id:tenant.id,name:tenant.name}).from(tenant).where(eq(tenant.slug,slug)).limit(1);if(!org)fail(404,"NOT_FOUND","Restaurant unavailable.");
  await tx.execute(sql`SELECT id FROM tenants WHERE id=${org.id} FOR SHARE`);
  await tx.execute(sql`SELECT tenant_id FROM restaurant_public_profiles WHERE tenant_id=${org.id} FOR SHARE`);
  const [enabled]=await tx.select({setting:profile}).from(tenant).innerJoin(profile,eq(profile.tenantId,tenant.id)).where(and(eq(tenant.id,org.id),inArray(tenant.status,["active","trial"]),eq(profile.published,true),eq(profile.onlineOrdersEnabled,true))).limit(1);
  if(!enabled)fail(409,"ORDERS_DISABLED","Restaurant is not accepting requests.");
  const [loc]=await tx.select({id:location.id}).from(location).where(eq(location.tenantId,org.id)).orderBy(location.id).limit(1);if(!loc)fail(409,"LOCATION_REQUIRED","Restaurant unavailable.");
  const priced=await priceLines(tx,{tenantId:org.id,locationId:loc.id},parsed.lines);
  if(priced.subtotal!==claim.subtotal||priced.subtotal<0||priced.lines.some(l=>l.unitPriceMinor<0))fail(409,"PRICE_CHANGED","Review the current prices.");
  const fulfillment=calculateFulfillment(enabled.setting,input,priced.subtotal);
  if(enabled.setting.fulfillmentVersion!==claim.fulfillment.version||fulfillment.feeMinor!==claim.fulfillment.fee||fulfillment.totalMinor!==claim.fulfillment.total)fail(409,"PRICE_CHANGED","Fulfillment fees or settings changed. Review again.");
  const id=randomUUID();
  const [created]=await tx.insert(onlineOrder).values({id,tenantId:org.id,locationId:loc.id,customerId:customer,requestKey:claim.key,requestHash:claim.hash,restaurantName:org.name,subtotalMinor:priced.subtotal,lines:priced.lines,fulfillmentMethod:input.method,deliveryFeeMinor:fulfillment.feeMinor,fulfillmentDetails:fulfillment.details}).returning();
  await tx.insert(onlineOrderEvent).values({id:randomUUID(),orderId:id,actorId:customer,status:"submitted"});
  return {order:publicOrder(created!),replayed:false};
 });
 res.setHeader("Cache-Control","no-store");res.status(result.replayed?200:201).json(result.order);
}));
customerOrdersRouter.get("/",route(async(req,res)=>{
 const customer=await verifiedCustomer(req),start=offset(req);
 const rows=await db.select(fields).from(onlineOrder).where(eq(onlineOrder.customerId,customer)).orderBy(desc(onlineOrder.createdAt),desc(onlineOrder.id)).limit(21).offset(start);
 res.setHeader("Cache-Control","no-store");res.json({orders:rows.slice(0,20),nextOffset:rows.length>20?start+20:null});
}));
customerOrdersRouter.post("/:id/cancel",route(async(req,res)=>{
 const customer=await verifiedCustomer(req),id=field(req.params.id,100,"Order ID",1),body=bodyObject(req),version=int(body.version,"Version",1,2_000_000_000);
 if(Object.keys(body).length!==1)fail(400,"INVALID_BODY","Expected version.");
 const result=await db.transaction(async tx=>{
  const [row]=await tx.update(onlineOrder).set({status:"cancelled",version:sql`${onlineOrder.version}+1`,updatedAt:new Date()}).where(and(eq(onlineOrder.id,id),eq(onlineOrder.customerId,customer),eq(onlineOrder.status,"submitted"),eq(onlineOrder.version,version))).returning();
  if(!row)fail(409,"ORDER_CHANGED","Order unavailable or already decided.");
  await tx.insert(onlineOrderEvent).values({id:randomUUID(),orderId:id,actorId:customer,status:"cancelled"});return publicOrder(row);
 });res.json(result);
}));
staffOnlineOrdersRouter.get("/",route(async(req,res)=>{
 const actor=await staff(req),start=offset(req);
 const rows=await db.select(fields).from(onlineOrder).where(eq(onlineOrder.tenantId,actor.tenantId)).orderBy(desc(onlineOrder.createdAt),desc(onlineOrder.id)).limit(21).offset(start);
 const [setting]=await db.select({enabled:profile.onlineOrdersEnabled,pickupEnabled:profile.pickupEnabled,deliveryEnabled:profile.deliveryEnabled,deliveryFeeMinor:profile.deliveryFeeMinor,deliveryMinimumMinor:profile.deliveryMinimumMinor,deliveryAreas:profile.deliveryAreas,pickupInstructions:profile.pickupInstructions,fulfillmentVersion:profile.fulfillmentVersion}).from(profile).where(eq(profile.tenantId,actor.tenantId)).limit(1);
 res.setHeader("Cache-Control","no-store");res.json({orders:rows.slice(0,20),nextOffset:rows.length>20?start+20:null,enabled:setting?.enabled??false,canConfigure:actor.role==="owner",fulfillment:setting??null});
}));
staffOnlineOrdersRouter.put("/settings",route(async(req,res)=>{
 const actor=await staff(req,true),body=bodyObject(req);if(Object.keys(body).length!==1||typeof body.enabled!=="boolean")fail(400,"INVALID_BODY","Expected enabled flag.");
 const enabled=body.enabled;
 await db.transaction(async tx=>{
  const [org]=await tx.select({status:tenant.status}).from(tenant).where(eq(tenant.id,actor.tenantId)).limit(1);
  if(enabled&&!["active","trial"].includes(org?.status??""))fail(409,"RESTAURANT_UNAVAILABLE","Restaurant unavailable.");
  const [row]=await tx.update(profile).set({onlineOrdersEnabled:enabled,updatedAt:new Date()}).where(and(eq(profile.tenantId,actor.tenantId),...(enabled?[eq(profile.published,true)]:[]))).returning({id:profile.tenantId});
  if(!row)fail(409,"PROFILE_REQUIRED","Publish the restaurant profile first.");
  await tx.insert(auditEvent).values({id:randomUUID(),tenantId:actor.tenantId,userId:actor.id,action:"online_orders.settings",details:{enabled}});
 });res.json({enabled});
}));
staffOnlineOrdersRouter.post("/:id/decision",route(async(req,res)=>{
 const actor=await staff(req),id=field(req.params.id,100,"Order ID",1),body=bodyObject(req),version=int(body.version,"Version",1,2_000_000_000),status=body.status;
 if(Object.keys(body).length!==2||(status!=="accepted"&&status!=="rejected"))fail(400,"INVALID_DECISION","Invalid order decision.");
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`SELECT id FROM tenants WHERE id=${actor.tenantId} FOR SHARE`);
  if(status==="accepted"){
   const [org]=await tx.select({status:tenant.status}).from(tenant).where(eq(tenant.id,actor.tenantId)).limit(1);
   if(!["active","trial"].includes(org?.status??""))fail(409,"RESTAURANT_UNAVAILABLE","Restaurant unavailable.");
  }
  const [member]=await tx.select({id:tenantMembership.id}).from(tenantMembership).where(and(eq(tenantMembership.tenantId,actor.tenantId),eq(tenantMembership.userId,actor.id),eq(tenantMembership.status,"active"),inArray(tenantMembership.role,["owner","manager"]))).limit(1);
  if(!member)fail(403,"ACCESS_DENIED","Active restaurant membership required.");
  const [row]=await tx.update(onlineOrder).set({status,version:sql`${onlineOrder.version}+1`,updatedAt:new Date()}).where(and(eq(onlineOrder.id,id),eq(onlineOrder.tenantId,actor.tenantId),eq(onlineOrder.status,"submitted"),eq(onlineOrder.version,version))).returning();
  if(!row)fail(409,"ORDER_CHANGED","Order unavailable or already decided.");
  await tx.insert(onlineOrderEvent).values({id:randomUUID(),orderId:id,actorId:actor.id,status});return publicOrder(row);
 });res.json(result);
}));

staffOnlineOrdersRouter.put("/fulfillment-settings",route(async(req,res)=>{
 const actor=await staff(req,true),input=parseFulfillmentSettings(bodyObject(req));
 const {fulfillmentVersion,...settings}=input;
 const saved=await db.transaction(async tx=>{
  const [row]=await tx.update(profile).set({...settings,fulfillmentVersion:sql`${profile.fulfillmentVersion}+1`,updatedAt:new Date()}).where(and(eq(profile.tenantId,actor.tenantId),eq(profile.fulfillmentVersion,fulfillmentVersion))).returning({version:profile.fulfillmentVersion});
  if(!row)fail(409,"SETTINGS_CHANGED","Publish a profile or refresh settings.");
  await tx.insert(auditEvent).values({id:randomUUID(),tenantId:actor.tenantId,userId:actor.id,action:"online_orders.fulfillment_settings",details:{pickupEnabled:settings.pickupEnabled,deliveryEnabled:settings.deliveryEnabled}});
  return row;
 });res.json(saved);
}));
staffOnlineOrdersRouter.post("/:id/fulfillment",route(async(req,res)=>{
 const actor=await staff(req),id=field(req.params.id,100,"Order ID",1),body=bodyObject(req),version=int(body.version,"Version",1,2_000_000_000);
 if(Object.keys(body).length!==2||typeof body.status!=="string"||!["preparing","ready","out_for_delivery","completed"].includes(body.status))fail(400,"INVALID_STATUS","Invalid fulfillment status.");
 const status=body.status as FulfillmentStatus;
 const result=await db.transaction(async tx=>{
  const [member]=await tx.select({id:tenantMembership.id}).from(tenantMembership).where(and(eq(tenantMembership.tenantId,actor.tenantId),eq(tenantMembership.userId,actor.id),eq(tenantMembership.status,"active"),inArray(tenantMembership.role,["owner","manager"]))).limit(1);
  if(!member)fail(403,"ACCESS_DENIED","Active membership required.");
  const [current]=await tx.select().from(onlineOrder).where(and(eq(onlineOrder.id,id),eq(onlineOrder.tenantId,actor.tenantId),eq(onlineOrder.status,"accepted"),eq(onlineOrder.version,version))).limit(1);
  if(!current||nextFulfillment(current.fulfillmentMethod,current.fulfillmentStatus)!==status)fail(409,"ORDER_CHANGED","Order status or permitted transition changed.");
  const [row]=await tx.update(onlineOrder).set({fulfillmentStatus:status,version:sql`${onlineOrder.version}+1`,updatedAt:new Date()}).where(and(eq(onlineOrder.id,id),eq(onlineOrder.tenantId,actor.tenantId),eq(onlineOrder.status,"accepted"),eq(onlineOrder.version,version))).returning();
  if(!row)fail(409,"ORDER_CHANGED","Order changed.");
  await tx.insert(onlineOrderEvent).values({id:randomUUID(),orderId:id,actorId:actor.id,status:"accepted",fulfillmentStatus:status});return publicOrder(row);
 });res.setHeader("Cache-Control","no-store");res.json(result);
}));

const updateFields={id:onlineOrderEvent.id,orderId:onlineOrder.id,restaurantName:onlineOrder.restaurantName,status:onlineOrderEvent.status,fulfillmentStatus:onlineOrderEvent.fulfillmentStatus,createdAt:onlineOrderEvent.createdAt};
// Only existing committed events; no actor identifiers, contact details or private notes.
for(const [router,isStaff] of [[customerOrdersRouter,false],[staffOnlineOrdersRouter,true]] as const){
 router.get("/updates",route(async(req,res)=>{
  const scope=isStaff?eq(onlineOrder.tenantId,(await staff(req)).tenantId):eq(onlineOrder.customerId,await verifiedCustomer(req));
  const updates=await db.select(updateFields).from(onlineOrderEvent).innerJoin(onlineOrder,eq(onlineOrderEvent.orderId,onlineOrder.id)).where(and(scope,isStaff?eq(onlineOrderEvent.status,"submitted"):inArray(onlineOrderEvent.status,["accepted","rejected"]))).orderBy(desc(onlineOrderEvent.createdAt),desc(onlineOrderEvent.id)).limit(20);
  res.setHeader("Cache-Control","no-store");res.json({updates});
 }));
 router.get("/:id/tracking",route(async(req,res)=>{
  const scope=isStaff?eq(onlineOrder.tenantId,(await staff(req)).tenantId):eq(onlineOrder.customerId,await verifiedCustomer(req));
  const id=field(req.params.id,100,"Order ID",1);
  const updates=await db.select(updateFields).from(onlineOrderEvent).innerJoin(onlineOrder,eq(onlineOrderEvent.orderId,onlineOrder.id)).where(and(scope,eq(onlineOrder.id,id))).orderBy(onlineOrderEvent.createdAt,onlineOrderEvent.id).limit(20);
  res.setHeader("Cache-Control","no-store");
  if(!updates.length)fail(404,"NOT_FOUND","Order unavailable.");
  res.json({updates});
 }));
}
