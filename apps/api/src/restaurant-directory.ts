import {Router,type Request,type Response} from "express";
import {and,eq,inArray,asc,desc,sql,type SQL} from "drizzle-orm";
import {fromNodeHeaders} from "better-auth/node";
import {randomUUID} from "node:crypto";
import {auth} from "./auth";
import {contextFor} from "./context";
import {db} from "./db";
import {tenant,restaurantPublicProfile as profile,auditEvent,tenantMembership,platformAdmin} from "./schema";
import {createIpRateLimiter} from "./production-hardening";
import {directoryQuery,validateProfile,kabulClock,isOpen} from "./restaurant-directory-policy";
import {emptyDirectoryProfile,type DirectoryRestaurant,type Cuisine} from "@dineflow/shared";
const active=inArray(tenant.status,["active","trial"]);
const projection={slug:tenant.slug,name:tenant.name,published:profile.published,featured:profile.featured,province:profile.province,city:profile.city,address:profile.address,cuisine:profile.cuisine,description:profile.description,coverUrl:profile.coverUrl,logoUrl:profile.logoUrl,hours:profile.hours,ratingAverage:sql<number|null>`(select avg(rr.rating)::float8 from restaurant_reviews rr where rr.tenant_id=${tenant.id} and rr.status='published')`,ratingCount:sql<number>`(select count(*)::int from restaurant_reviews rr where rr.tenant_id=${tenant.id} and rr.status='published')`};
const publicRow=(row:{slug:string;name:string;published:boolean;featured:boolean;province:string;city:string;address:string;cuisine:string;description:Record<string,string>;coverUrl:string|null;logoUrl:string|null;hours:{day:number;open:string;close:string}[];ratingAverage:number|null;ratingCount:number}):DirectoryRestaurant=>({...row,cuisine:row.cuisine as Cuisine,openNow:isOpen(row.hours)});
function endpoint(fn:(req:Request,res:Response)=>Promise<void>){return (req:Request,res:Response)=>{void fn(req,res).catch(()=>{if(!res.headersSent)res.status(503).json({code:"DIRECTORY_UNAVAILABLE"});});};}
export const publicDirectoryRouter=Router();
publicDirectoryRouter.use(createIpRateLimiter(180));
publicDirectoryRouter.get("/restaurants",endpoint(async(req,res)=>{
 const q=directoryQuery(req.query);if(!q){res.status(400).json({code:"INVALID_FILTER"});return;}
 const filters:SQL[]=[eq(profile.published,true),active];
 if(q.q)filters.push(sql`strpos(lower(${tenant.name}),lower(${q.q}))>0`);
 if(q.province)filters.push(eq(profile.province,q.province));
 if(q.city)filters.push(sql`strpos(lower(${profile.city}),lower(${q.city}))>0`);
 if(q.cuisine)filters.push(eq(profile.cuisine,q.cuisine));
 if(q.open){const {day,time}=kabulClock();const previous=(day+6)%7;
  filters.push(sql`exists(select 1 from jsonb_array_elements(${profile.hours}) h where ((h->>'day')::int=${day} and ((h->>'open'<h->>'close' and ${time}>=h->>'open' and ${time}<h->>'close') or (h->>'open'>h->>'close' and ${time}>=h->>'open'))) or ((h->>'day')::int=${previous} and h->>'open'>h->>'close' and ${time}<h->>'close'))`);
 }
 const rows=await db.select(projection).from(profile).innerJoin(tenant,eq(profile.tenantId,tenant.id)).where(and(...filters))
 .orderBy(...(q.sort==="name"?[asc(tenant.name),asc(tenant.slug)]:[desc(profile.featured),asc(tenant.name),asc(tenant.slug)]))
 .limit(q.limit+1).offset(q.offset);
 res.json({restaurants:rows.slice(0,q.limit).map(publicRow),nextOffset:rows.length>q.limit?q.offset+q.limit:null});
}));
publicDirectoryRouter.get("/restaurants/:slug",endpoint(async(req,res)=>{
 const slug=req.params.slug;if(typeof slug!=="string"||!slug){res.status(400).json({code:"INVALID_SLUG"});return;}
 const [row]=await db.select(projection).from(profile).innerJoin(tenant,eq(profile.tenantId,tenant.id))
 .where(and(active,eq(profile.published,true),eq(tenant.slug,slug))).limit(1);
 if(!row){res.status(404).json({code:"NOT_FOUND"});return;}res.json(publicRow(row));
}));
async function owner(req:Request,res:Response){
 const session=await auth.api.getSession({headers:fromNodeHeaders(req.headers)});
 if(!session){res.status(401).json({code:"UNAUTHENTICATED"});return null;}
 const ctx=await contextFor(session.user);
 if(!ctx||ctx.role!=="owner"||!ctx.tenantId||ctx.needsActivation){res.status(403).json({code:"ACCESS_DENIED"});return null;}
 return {id:session.user.id,tenantId:ctx.tenantId};
}
export const ownerDirectoryRouter=Router();
ownerDirectoryRouter.get("/",endpoint(async(req,res)=>{
 const actor=await owner(req,res);if(!actor)return;
 const [row]=await db.select().from(profile).where(eq(profile.tenantId,actor.tenantId)).limit(1);
 if(!row){res.json(emptyDirectoryProfile);return;}
 const {published,province,city,address,cuisine,description,coverUrl,logoUrl,hours}=row;
 res.json({published,province,city,address,cuisine,description,coverUrl,logoUrl,hours});
}));
ownerDirectoryRouter.put("/",endpoint(async(req,res)=>{
 const actor=await owner(req,res);if(!actor)return;
 const data=validateProfile(req.body);if(!data){res.status(400).json({code:"INVALID_PROFILE"});return;}
 const saved=await db.transaction(async tx=>{
  const [member]=await tx.select({id:tenantMembership.id}).from(tenantMembership).where(and(eq(tenantMembership.userId,actor.id),eq(tenantMembership.tenantId,actor.tenantId),eq(tenantMembership.role,"owner"),eq(tenantMembership.status,"active"))).limit(1);
  if(!member)return false;
  await tx.insert(profile).values({tenantId:actor.tenantId,...data}).onConflictDoUpdate({target:profile.tenantId,set:{...data,updatedAt:new Date()}});
  await tx.insert(auditEvent).values({id:randomUUID(),userId:actor.id,tenantId:actor.tenantId,action:"directory.profile_updated",details:{published:data.published}});
  return true;
 });
 if(!saved){res.status(403).json({code:"ACCESS_DENIED"});return;}res.json(data);
}));
export const featuredDirectoryRouter=Router();
featuredDirectoryRouter.put("/:slug",endpoint(async(req,res)=>{
 const slug=req.params.slug;if(typeof slug!=="string"||!slug){res.status(400).json({code:"INVALID_SLUG"});return;}
 const session=await auth.api.getSession({headers:fromNodeHeaders(req.headers)});
 if(!session){res.status(401).json({code:"UNAUTHENTICATED"});return;}
 const ctx=await contextFor(session.user);
 if(ctx?.role!=="platform_admin"){res.status(403).json({code:"ACCESS_DENIED"});return;}
 if(typeof req.body?.featured!=="boolean"||Object.keys(req.body).length!==1){res.status(400).json({code:"INVALID_FEATURE"});return;}
 const [row]=await db.select({tenantId:tenant.id}).from(tenant).innerJoin(profile,eq(profile.tenantId,tenant.id)).where(eq(tenant.slug,slug)).limit(1);
 if(!row){res.status(404).json({code:"NOT_FOUND"});return;}
 const saved=await db.transaction(async tx=>{
  const [admin]=await tx.select().from(platformAdmin).where(eq(platformAdmin.userId,session.user.id)).limit(1);
  if(!admin)return false;
  await tx.update(profile).set({featured:req.body.featured,updatedAt:new Date()}).where(eq(profile.tenantId,row.tenantId));
  await tx.insert(auditEvent).values({id:randomUUID(),userId:session.user.id,tenantId:row.tenantId,action:"directory.featured_updated",details:{featured:req.body.featured}});
  return true;
 });
 if(!saved){res.status(403).json({code:"ACCESS_DENIED"});return;}res.json({featured:req.body.featured});
}));
