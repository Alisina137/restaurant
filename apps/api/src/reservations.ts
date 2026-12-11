import {Router,type Request} from "express";
import {and,asc,desc,eq,gte,gt,lt,notExists,sql} from "drizzle-orm";
import {randomUUID} from "node:crypto";
import {db} from "./db";
import {tableReservation as reservation,reservationEvent,tenant,location,restaurantPublicProfile as profile,diningTable,tenantMembership,auditEvent} from "./schema";
import {verifiedCustomer,staff} from "./online-orders";
import {bodyObject,field,int,fail,route} from "./menu-helpers";
import {createIpRateLimiter} from "./production-hardening";
import {reservationStart,validReservation,reservationDuration,reservationActions,type ReservationStatus} from "@dineflow/shared";
const fields={id:reservation.id,restaurantName:reservation.restaurantName,startsAt:reservation.startsAt,endsAt:reservation.endsAt,partySize:reservation.partySize,phone:reservation.phone,note:reservation.note,status:reservation.status,version:reservation.version,tableLabel:reservation.tableLabel};
function project(row:typeof reservation.$inferSelect){const {id,restaurantName,startsAt,endsAt,partySize,phone,note,status,version,tableLabel}=row;return {id,restaurantName,startsAt,endsAt,partySize,phone,note,status,version,tableLabel};}
function offset(req:Request){const s=req.query.offset??"0";if(typeof s!=="string"||!/^\d{1,5}$/.test(s)||Number(s)>10000)fail(400,"INVALID_OFFSET","Invalid page.");return Number(s);}
export const publicReservationsRouter=Router(),customerReservationsRouter=Router(),staffReservationsRouter=Router();
for(const router of [customerReservationsRouter,staffReservationsRouter]){router.use(createIpRateLimiter(120));router.use((_req,res,next)=>{res.setHeader("Cache-Control","no-store");next();});}
publicReservationsRouter.get("/restaurants/:slug/reservations",createIpRateLimiter(120),route(async(req,res)=>{
 const slug=field(req.params.slug,48,"Restaurant",3);
 const [row]=await db.select({enabled:profile.reservationsEnabled}).from(profile).innerJoin(tenant,eq(profile.tenantId,tenant.id)).where(and(eq(tenant.slug,slug),eq(profile.published,true),sql`${tenant.status} IN ('active','trial')`)).limit(1);
 if(!row)fail(404,"NOT_FOUND","Restaurant unavailable.");res.setHeader("Cache-Control","no-store");res.json(row);
}));
customerReservationsRouter.post("/request/:slug",createIpRateLimiter(30),route(async(req,res)=>{
 const customer=await verifiedCustomer(req),slug=field(req.params.slug,48,"Restaurant",3),body=bodyObject(req);
 if(Object.keys(body).length!==5)fail(400,"INVALID_REQUEST","Invalid reservation fields.");
 const input={date:field(body.date,10,"Date",10),time:field(body.time,5,"Time",5),partySize:int(body.partySize,"Guests",1,20),phone:field(body.phone,16,"Phone",7),note:field(body.note,400,"Note")};
 const start=reservationStart(input.date,input.time);if(!start||!/^\+?[0-9]{7,15}$/.test(input.phone))fail(400,"INVALID_RESERVATION","Invalid reservation.");
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`SET LOCAL lock_timeout='5s'`);
  const [org]=await tx.select({id:tenant.id,name:tenant.name}).from(tenant).where(eq(tenant.slug,slug)).limit(1);if(!org)fail(404,"NOT_FOUND","Restaurant unavailable.");
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${"reservation:"+org.id},0))`);
  const [old]=await tx.select().from(reservation).where(and(eq(reservation.tenantId,org.id),eq(reservation.customerId,customer),eq(reservation.startsAt,start))).limit(1);
  if(old){if(old.partySize!==input.partySize||old.phone!==input.phone||old.note!==input.note)fail(409,"REQUEST_EXISTS","A request already exists for this time.");return {row:old,replay:true};}
  if(!validReservation(input))fail(400,"INVALID_RESERVATION","Choose a half-hour time 30 minutes to 30 days ahead.");
  await tx.execute(sql`SELECT id FROM tenants WHERE id=${org.id} FOR SHARE`);await tx.execute(sql`SELECT tenant_id FROM restaurant_public_profiles WHERE tenant_id=${org.id} FOR SHARE`);
  const [enabled]=await tx.select({id:profile.tenantId}).from(profile).innerJoin(tenant,eq(profile.tenantId,tenant.id)).where(and(eq(profile.tenantId,org.id),eq(profile.published,true),eq(profile.reservationsEnabled,true),sql`${tenant.status} IN ('active','trial')`)).limit(1);if(!enabled)fail(409,"RESERVATIONS_DISABLED","Reservations unavailable.");
  const [loc]=await tx.select({id:location.id}).from(location).where(eq(location.tenantId,org.id)).orderBy(location.id).limit(1);if(!loc)fail(409,"LOCATION_REQUIRED","Restaurant unavailable.");
  const [suitable]=await tx.select({id:diningTable.id}).from(diningTable).where(and(eq(diningTable.tenantId,org.id),eq(diningTable.locationId,loc.id),eq(diningTable.active,true),sql`${diningTable.archivedAt} IS NULL`,gte(diningTable.seats,input.partySize))).limit(1);if(!suitable)fail(409,"NO_TABLE","No suitable table.");
  const [row]=await tx.insert(reservation).values({id:randomUUID(),tenantId:org.id,locationId:loc.id,customerId:customer,restaurantName:org.name,startsAt:start,endsAt:new Date(start.getTime()+reservationDuration),partySize:input.partySize,phone:input.phone,note:input.note}).returning();
  await tx.insert(reservationEvent).values({id:randomUUID(),reservationId:row!.id,actorId:customer,status:"requested"});return {row:row!,replay:false};
 });res.status(result.replay?200:201).json(project(result.row));
}));
customerReservationsRouter.get("/",route(async(req,res)=>{
 const id=await verifiedCustomer(req),n=offset(req);const rows=await db.select(fields).from(reservation).where(eq(reservation.customerId,id)).orderBy(desc(reservation.startsAt),desc(reservation.id)).limit(21).offset(n);
 res.json({reservations:rows.slice(0,20),nextOffset:rows.length>20?n+20:null});
}));
staffReservationsRouter.get("/",route(async(req,res)=>{
 const actor=await staff(req),n=offset(req);const rows=await db.select(fields).from(reservation).where(eq(reservation.tenantId,actor.tenantId)).orderBy(desc(reservation.startsAt),desc(reservation.id)).limit(21).offset(n);
 const [p]=await db.select({enabled:profile.reservationsEnabled}).from(profile).where(eq(profile.tenantId,actor.tenantId)).limit(1);res.json({reservations:rows.slice(0,20),nextOffset:rows.length>20?n+20:null,enabled:p?.enabled??false,canConfigure:actor.role==="owner"});
}));
staffReservationsRouter.put("/settings",route(async(req,res)=>{
 const actor=await staff(req,true),body=bodyObject(req);if(Object.keys(body).length!==1||typeof body.enabled!=="boolean")fail(400,"INVALID_SETTINGS","Expected enabled flag.");const enabled=body.enabled;
 await db.transaction(async tx=>{
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${"reservation:"+actor.tenantId},0))`);
  const [member]=await tx.select({id:tenantMembership.id}).from(tenantMembership).where(and(eq(tenantMembership.tenantId,actor.tenantId),eq(tenantMembership.userId,actor.id),eq(tenantMembership.role,"owner"),eq(tenantMembership.status,"active"))).limit(1);if(!member)fail(403,"ACCESS_DENIED","Active owner required.");
  const [org]=await tx.select({status:tenant.status}).from(tenant).where(eq(tenant.id,actor.tenantId)).limit(1);if(enabled&&!["active","trial"].includes(org?.status??""))fail(409,"RESTAURANT_UNAVAILABLE","Restaurant unavailable.");
  const [saved]=await tx.update(profile).set({reservationsEnabled:enabled,updatedAt:new Date()}).where(and(eq(profile.tenantId,actor.tenantId),...(enabled?[eq(profile.published,true)]:[]))).returning({id:profile.tenantId});if(!saved)fail(409,"PROFILE_REQUIRED","Publish profile first.");
  await tx.insert(auditEvent).values({id:randomUUID(),tenantId:actor.tenantId,userId:actor.id,action:"reservations.settings",details:{enabled}});
 });res.json({enabled});
}));
for(const [router,isStaff] of [[customerReservationsRouter,false],[staffReservationsRouter,true]] as const){
 router.post("/:id/status",route(async(req,res)=>{
  const actor=isStaff?await staff(req):null,customer=actor?null:await verifiedCustomer(req),id=field(req.params.id,100,"Reservation",1),body=bodyObject(req),version=int(body.version,"Version",1,2000000000),status=body.status as ReservationStatus;
  if(Object.keys(body).length!==2||!["confirmed","declined","cancelled","completed","no_show"].includes(status)||(!isStaff&&status!=="cancelled"))fail(400,"INVALID_STATUS","Invalid status.");
  const scope=actor?eq(reservation.tenantId,actor.tenantId):eq(reservation.customerId,customer!);
  const result=await db.transaction(async tx=>{
   await tx.execute(sql`SET LOCAL lock_timeout='5s'`);
   const [initial]=await tx.select({tenantId:reservation.tenantId}).from(reservation).where(and(scope,eq(reservation.id,id))).limit(1);if(!initial)fail(404,"NOT_FOUND","Reservation unavailable.");
   await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${"reservation:"+initial.tenantId},0))`);
   if(actor){const [member]=await tx.select({id:tenantMembership.id}).from(tenantMembership).where(and(eq(tenantMembership.tenantId,actor.tenantId),eq(tenantMembership.userId,actor.id),eq(tenantMembership.status,"active"),sql`${tenantMembership.role} IN ('owner','manager')`)).limit(1);if(!member)fail(403,"ACCESS_DENIED","Active membership required.");}
   const [current]=await tx.select().from(reservation).where(and(scope,eq(reservation.id,id),eq(reservation.version,version))).limit(1);
   if(!current||!reservationActions(current.status,isStaff,current.startsAt.toISOString()).includes(status))fail(409,"RESERVATION_CHANGED","Refresh reservation.");
   let tableId=current.tableId,tableLabel=current.tableLabel;
   if(status==="confirmed"){
    await tx.execute(sql`SELECT id FROM tenants WHERE id=${current.tenantId} FOR SHARE`);
    const [org]=await tx.select({status:tenant.status}).from(tenant).where(eq(tenant.id,current.tenantId)).limit(1);if(!["active","trial"].includes(org?.status??""))fail(409,"RESTAURANT_UNAVAILABLE","Restaurant unavailable.");
    const [table]=await tx.select({id:diningTable.id,label:diningTable.label}).from(diningTable).where(and(eq(diningTable.tenantId,current.tenantId),eq(diningTable.locationId,current.locationId),eq(diningTable.active,true),sql`${diningTable.archivedAt} IS NULL`,gte(diningTable.seats,current.partySize),notExists(tx.select({id:reservation.id}).from(reservation).where(and(eq(reservation.tableId,diningTable.id),eq(reservation.status,"confirmed"),lt(reservation.startsAt,current.endsAt),gt(reservation.endsAt,current.startsAt)))))).orderBy(asc(diningTable.seats),asc(diningTable.id)).limit(1).for("update");
    if(!table)fail(409,"NO_TABLE","No suitable unreserved table.");tableId=table.id;tableLabel=table.label;
   }
   const [saved]=await tx.update(reservation).set({status,tableId,tableLabel,version:sql`${reservation.version}+1`,updatedAt:new Date()}).where(and(scope,eq(reservation.id,id),eq(reservation.version,version))).returning();
   if(!saved)fail(409,"RESERVATION_CHANGED","Refresh reservation.");
   await tx.insert(reservationEvent).values({id:randomUUID(),reservationId:id,actorId:actor?.id??customer!,status});return project(saved);
  });res.json(result);
 }));
}
