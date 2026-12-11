import {Router,type Request} from "express";
import {and,eq,desc,sql,ne,inArray} from "drizzle-orm";
import {randomUUID} from "node:crypto";
import {fromNodeHeaders} from "better-auth/node";
import {auth} from "./auth";
import {contextFor} from "./context";
import {db} from "./db";
import {tenant,restaurantPublicProfile as profile,restaurantReview as review,restaurantFavorite as favorite,restaurantReviewReport as report,onlineOrder,tableReservation,platformAdmin,auditEvent} from "./schema";
import {verifiedCustomer} from "./online-orders";
import {bodyObject,field,int,fail,route} from "./menu-helpers";
import {createIpRateLimiter} from "./production-hardening";
const publicFields={id:review.id,rating:review.rating,comment:review.comment,updatedAt:review.updatedAt};
const ownFields={...publicFields,status:review.status,version:review.version};
const active=inArray(tenant.status,["active","trial"]);
const visible=and(active,eq(profile.published,true));
export const publicReputationRouter=Router(),customerReputationRouter=Router(),platformReputationRouter=Router();
for(const router of [customerReputationRouter,platformReputationRouter]){router.use(createIpRateLimiter(120));router.use((_req,res,next)=>{res.setHeader("Cache-Control","no-store");next();});}
function offset(req:Request){const raw=req.query.offset??"0";if(typeof raw!=="string"||!/^\d{1,5}$/.test(raw)||Number(raw)>10000)fail(400,"INVALID_OFFSET","Invalid page.");return Number(raw);}
async function restaurant(slug:unknown,publicOnly=true){const key=field(slug,48,"Restaurant",3);const [row]=await db.select({id:tenant.id}).from(tenant).leftJoin(profile,eq(tenant.id,profile.tenantId)).where(and(eq(tenant.slug,key),publicOnly?visible:undefined)).limit(1);if(!row)fail(404,"NOT_FOUND","Restaurant unavailable.");return row.id;}
async function eligible(customer:string,tenantId:string){const [order,reservation]=await Promise.all([db.select({id:onlineOrder.id}).from(onlineOrder).where(and(eq(onlineOrder.customerId,customer),eq(onlineOrder.tenantId,tenantId),eq(onlineOrder.status,"accepted"),eq(onlineOrder.fulfillmentStatus,"completed"))).limit(1),db.select({id:tableReservation.id}).from(tableReservation).where(and(eq(tableReservation.customerId,customer),eq(tableReservation.tenantId,tenantId),eq(tableReservation.status,"completed"))).limit(1)]);return !!(order.length||reservation.length);}
publicReputationRouter.get("/restaurants/:slug/reviews",createIpRateLimiter(180),route(async(req,res)=>{
 const id=await restaurant(req.params.slug),n=offset(req);
 const where=and(eq(review.tenantId,id),eq(review.status,"published"),visible);
 const [rows,summary]=await Promise.all([db.select(publicFields).from(review).innerJoin(tenant,eq(review.tenantId,tenant.id)).innerJoin(profile,eq(tenant.id,profile.tenantId)).where(where).orderBy(desc(review.updatedAt),desc(review.id)).limit(21).offset(n),db.select({average:sql<number|null>`avg(${review.rating})::float8`,count:sql<number>`count(*)::int`}).from(review).innerJoin(tenant,eq(review.tenantId,tenant.id)).innerJoin(profile,eq(tenant.id,profile.tenantId)).where(where)]);
 res.setHeader("Cache-Control","no-store");res.json({reviews:rows.slice(0,20),average:summary[0]?.average??null,count:summary[0]?.count??0,nextOffset:rows.length>20?n+20:null});
}));
customerReputationRouter.get("/favorites",route(async(req,res)=>{
 const id=await verifiedCustomer(req),n=offset(req);const rows=await db.select({slug:tenant.slug,name:tenant.name,province:profile.province,city:profile.city}).from(favorite).innerJoin(tenant,eq(favorite.tenantId,tenant.id)).innerJoin(profile,eq(tenant.id,profile.tenantId)).where(and(eq(favorite.customerId,id),visible)).orderBy(desc(favorite.createdAt),tenant.slug).limit(21).offset(n);res.json({favorites:rows.slice(0,20),nextOffset:rows.length>20?n+20:null});
}));
customerReputationRouter.get("/restaurants/:slug",route(async(req,res)=>{
 const customer=await verifiedCustomer(req),id=await restaurant(req.params.slug);
 const [favorites,reviews,allowed]=await Promise.all([db.select({id:favorite.tenantId}).from(favorite).where(and(eq(favorite.customerId,customer),eq(favorite.tenantId,id))).limit(1),db.select(ownFields).from(review).where(and(eq(review.customerId,customer),eq(review.tenantId,id))).limit(1),eligible(customer,id)]);
 res.json({favorite:!!favorites.length,eligible:allowed,review:reviews[0]??null});
}));
customerReputationRouter.put("/restaurants/:slug/favorite",route(async(req,res)=>{
 const customer=await verifiedCustomer(req),body=bodyObject(req);if(Object.keys(body).length!==1||typeof body.favorite!=="boolean")fail(400,"INVALID_FAVORITE","Expected favorite flag.");
 const id=await restaurant(req.params.slug,body.favorite);
 if(body.favorite)await db.insert(favorite).values({customerId:customer,tenantId:id}).onConflictDoNothing();else await db.delete(favorite).where(and(eq(favorite.customerId,customer),eq(favorite.tenantId,id)));
 res.json({favorite:body.favorite});
}));
customerReputationRouter.put("/restaurants/:slug/review",route(async(req,res)=>{
 const customer=await verifiedCustomer(req),id=await restaurant(req.params.slug),body=bodyObject(req);
 if(Object.keys(body).length!==3)fail(400,"INVALID_REVIEW","Invalid review fields.");
 const rating=int(body.rating,"Rating",1,5),comment=field(body.comment,1000,"Review"),version=int(body.version,"Version",0,2000000000);
 if(!await eligible(customer,id))fail(403,"REVIEW_INELIGIBLE","Completed order or reservation required.");
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${"review:"+customer+":"+id},0))`);
  const [old]=await tx.select().from(review).where(and(eq(review.customerId,customer),eq(review.tenantId,id))).limit(1).for("update");
  if(old?.status==="hidden")fail(409,"REVIEW_HIDDEN","Review is moderated.");
  if(old&&(old.rating===rating&&old.comment===comment&&old.status==="published")){const {id,rating,comment,updatedAt,status,version}=old;return {id,rating,comment,updatedAt,status,version};}
  if((old?.version??0)!==version)fail(409,"REVIEW_CHANGED","Refresh review.");
  if(old){const [saved]=await tx.update(review).set({rating,comment,status:"published",version:old.version+1,updatedAt:new Date()}).where(eq(review.id,old.id)).returning(ownFields);return saved!;}
  const [saved]=await tx.insert(review).values({id:randomUUID(),tenantId:id,customerId:customer,rating,comment}).returning(ownFields);return saved!;
 });res.json(result);
}));
customerReputationRouter.post("/restaurants/:slug/withdraw",route(async(req,res)=>{
 const customer=await verifiedCustomer(req),id=await restaurant(req.params.slug,false),body=bodyObject(req);if(Object.keys(body).length!==1)fail(400,"INVALID_REVIEW","Invalid request.");const version=int(body.version,"Version",1,2000000000);
 const [saved]=await db.update(review).set({status:"withdrawn",version:sql`${review.version}+1`,updatedAt:new Date()}).where(and(eq(review.tenantId,id),eq(review.customerId,customer),eq(review.version,version),eq(review.status,"published"))).returning(ownFields);
 if(!saved)fail(409,"REVIEW_CHANGED","Refresh review.");res.json(saved);
}));
customerReputationRouter.post("/reviews/:id/report",createIpRateLimiter(30),route(async(req,res)=>{
 const customer=await verifiedCustomer(req),id=field(req.params.id,100,"Review",1),body=bodyObject(req);if(Object.keys(body).length!==1)fail(400,"INVALID_REPORT","Invalid report.");const reason=field(body.reason,400,"Reason",1);
 const [row]=await db.select({id:review.id}).from(review).innerJoin(tenant,eq(review.tenantId,tenant.id)).innerJoin(profile,eq(tenant.id,profile.tenantId)).where(and(eq(review.id,id),eq(review.status,"published"),ne(review.customerId,customer),visible)).limit(1);if(!row)fail(404,"NOT_FOUND","Review unavailable.");
 await db.insert(report).values({id:randomUUID(),reviewId:id,reporterId:customer,reason}).onConflictDoNothing();res.json({reported:true});
}));
async function admin(req:Request){const session=await auth.api.getSession({headers:fromNodeHeaders(req.headers)});if(!session)fail(401,"UNAUTHENTICATED","Sign in required.");const ctx=await contextFor(session.user);if(ctx?.role!=="platform_admin"||ctx.needsActivation)fail(403,"ACCESS_DENIED","Platform admin required.");return session.user.id;}
platformReputationRouter.get("/",route(async(req,res)=>{
 await admin(req);const n=offset(req);
 const rows=await db.select({...ownFields,restaurantName:tenant.name,reports:sql<number>`(select count(*)::int from restaurant_review_reports rr where rr.review_id=${review.id})`,reasons:sql<string[]>`coalesce((select json_agg(x.reason) from (select reason from restaurant_review_reports rr where rr.review_id=${review.id} order by created_at desc limit 5) x),'[]'::json)`}).from(review).innerJoin(tenant,eq(review.tenantId,tenant.id)).where(ne(review.status,"withdrawn")).orderBy(sql`(select count(*) from restaurant_review_reports rr where rr.review_id=${review.id}) desc`,desc(review.updatedAt),desc(review.id)).limit(21).offset(n);
 res.json({reviews:rows.slice(0,20),nextOffset:rows.length>20?n+20:null});
}));
platformReputationRouter.post("/:id/status",route(async(req,res)=>{
 const actor=await admin(req),id=field(req.params.id,100,"Review",1),body=bodyObject(req),version=int(body.version,"Version",1,2000000000),status=body.status;
 if(Object.keys(body).length!==2||(status!=="hidden"&&status!=="published"))fail(400,"INVALID_STATUS","Invalid moderation status.");
 const saved=await db.transaction(async tx=>{
  const [member]=await tx.select({id:platformAdmin.userId}).from(platformAdmin).where(eq(platformAdmin.userId,actor)).limit(1);if(!member)fail(403,"ACCESS_DENIED","Platform admin required.");
  const [row]=await tx.update(review).set({status,version:sql`${review.version}+1`,updatedAt:new Date()}).where(and(eq(review.id,id),eq(review.version,version),eq(review.status,status==="hidden"?"published":"hidden"))).returning();if(!row)fail(409,"REVIEW_CHANGED","Refresh review.");
  await tx.insert(auditEvent).values({id:randomUUID(),userId:actor,tenantId:row.tenantId,action:"reputation.moderated",details:{reviewId:id,status}});return {id,status,version:row.version};
 });res.json(saved);
}));
