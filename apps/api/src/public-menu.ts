import {Router,type Request,type Response} from "express";
import {and,asc,eq,inArray,isNull,sql,type SQL} from "drizzle-orm";
import {db} from "./db";
import {tenant,location,restaurantPublicProfile,menuCategory,menuItem,menuItemGroup,menuModifierGroup,menuModifierOption,menuImage} from "./schema";
import {loadMenuImage} from "./media-storage";
import {createIpRateLimiter} from "./production-hardening";
import type {PublicMenu,PublicMenuItem,PublicMenuGroup} from "@dineflow/shared";
export const publicMenuRouter=Router();
publicMenuRouter.use("/restaurants/:slug/menu",createIpRateLimiter(240));
function endpoint(fn:(req:Request,res:Response)=>Promise<void>){return (req:Request,res:Response)=>{void fn(req,res).catch(()=>{if(!res.headersSent)res.status(503).json({code:"PUBLIC_MENU_UNAVAILABLE"});});};}
export function parseMenuQuery(q:Record<string,unknown>){
 const search=q.q??"",category=q.category??"",available=q.available??"false",offset=q.offset??"0",limit=q.limit??"24";
 if(typeof search!=="string"||search.length>100||typeof category!=="string"||category.length>100||!["true","false"].includes(String(available))||typeof available!=="string"||typeof offset!=="string"||typeof limit!=="string"||!/^\d{1,5}$/.test(offset)||!/^\d{1,2}$/.test(limit)||Number(offset)>10000||Number(limit)<1||Number(limit)>50)return null;
 return {search:search.trim(),category,available:available==="true",offset:Number(offset),limit:Number(limit)};
}
async function scope(slug:unknown){
 if(typeof slug!=="string"||!/^[a-z0-9-]{3,48}$/.test(slug))return null;
 const [row]=await db.select({tenantId:tenant.id,locationId:location.id}).from(tenant)
 .innerJoin(restaurantPublicProfile,eq(restaurantPublicProfile.tenantId,tenant.id))
 .innerJoin(location,eq(location.tenantId,tenant.id))
 .where(and(eq(tenant.slug,slug),inArray(tenant.status,["active","trial"]),eq(restaurantPublicProfile.published,true))).limit(1);
 return row??null;
}
type Scope=NonNullable<Awaited<ReturnType<typeof scope>>>;
const itemProjection={id:menuItem.id,categoryId:menuItem.categoryId,nameFa:menuItem.nameFa,namePs:menuItem.namePs,nameEn:menuItem.nameEn,description:menuItem.description,allergens:menuItem.allergens,priceMinor:menuItem.priceMinor,soldOut:menuItem.soldOut,preparationMinutes:menuItem.preparationMinutes,imageId:menuImage.id};
function visible(s:Scope){return and(eq(menuItem.tenantId,s.tenantId),eq(menuItem.locationId,s.locationId),eq(menuItem.published,true),isNull(menuItem.archivedAt),eq(menuCategory.tenantId,s.tenantId),eq(menuCategory.locationId,s.locationId),eq(menuCategory.published,true),isNull(menuCategory.archivedAt));}
function items(s:Scope){return db.select(itemProjection).from(menuItem).innerJoin(menuCategory,eq(menuCategory.id,menuItem.categoryId)).leftJoin(menuImage,and(eq(menuImage.id,menuItem.imageId),eq(menuImage.tenantId,s.tenantId),eq(menuImage.locationId,s.locationId)));}
async function withGroups(s:Scope,rows:Omit<PublicMenuItem,"groups">[]):Promise<PublicMenuItem[]>{
 if(!rows.length)return [];
 const groups=await db.select({itemId:menuItemGroup.itemId,id:menuModifierGroup.id,nameFa:menuModifierGroup.nameFa,namePs:menuModifierGroup.namePs,nameEn:menuModifierGroup.nameEn,minSelections:menuModifierGroup.minSelections,maxSelections:menuModifierGroup.maxSelections}).from(menuItemGroup).innerJoin(menuModifierGroup,eq(menuModifierGroup.id,menuItemGroup.groupId)).where(and(inArray(menuItemGroup.itemId,rows.map(r=>r.id)),eq(menuModifierGroup.tenantId,s.tenantId),eq(menuModifierGroup.locationId,s.locationId),isNull(menuModifierGroup.archivedAt))).orderBy(asc(menuModifierGroup.id));
 const ids=[...new Set(groups.map(g=>g.id))];
 const options=ids.length?await db.select({groupId:menuModifierOption.groupId,id:menuModifierOption.id,nameFa:menuModifierOption.nameFa,namePs:menuModifierOption.namePs,nameEn:menuModifierOption.nameEn,deltaMinor:menuModifierOption.deltaMinor}).from(menuModifierOption).where(and(inArray(menuModifierOption.groupId,ids),eq(menuModifierOption.active,true))).orderBy(asc(menuModifierOption.sortOrder),asc(menuModifierOption.id)):[];
 const byGroup=new Map<string,PublicMenuGroup["options"]>();for(const {groupId,...option} of options){const list=byGroup.get(groupId)??[];list.push(option);byGroup.set(groupId,list);}
 const byItem=new Map<string,PublicMenuGroup[]>();for(const {itemId,...group} of groups){const list=byItem.get(itemId)??[];list.push({...group,options:byGroup.get(group.id)??[]});byItem.set(itemId,list);}
 return rows.map(r=>({...r,groups:byItem.get(r.id)??[]}));
}
const missing=(res:Response)=>{res.status(404).json({code:"NOT_FOUND"});};
publicMenuRouter.get("/restaurants/:slug/menu",endpoint(async(req,res)=>{
 const q=parseMenuQuery(req.query);if(!q){res.status(400).json({code:"INVALID_FILTER"});return;}
 const s=await scope(req.params.slug);if(!s){missing(res);return;}
 const categories=await db.select({id:menuCategory.id,nameFa:menuCategory.nameFa,namePs:menuCategory.namePs,nameEn:menuCategory.nameEn}).from(menuCategory).where(and(eq(menuCategory.tenantId,s.tenantId),eq(menuCategory.locationId,s.locationId),eq(menuCategory.published,true),isNull(menuCategory.archivedAt))).orderBy(asc(menuCategory.sortOrder),asc(menuCategory.id)).limit(300);
 const filters:SQL[]=[];if(q.category)filters.push(eq(menuItem.categoryId,q.category));if(q.available)filters.push(eq(menuItem.soldOut,false));
 if(q.search)filters.push(sql`(strpos(lower(${menuItem.nameFa}),lower(${q.search}))>0 OR strpos(lower(${menuItem.namePs}),lower(${q.search}))>0 OR strpos(lower(${menuItem.nameEn}),lower(${q.search}))>0)`);
 const rows=await items(s).where(and(visible(s),...filters)).orderBy(asc(menuCategory.sortOrder),asc(menuCategory.id),asc(menuItem.sortOrder),asc(menuItem.id)).limit(q.limit+1).offset(q.offset);
 const result:PublicMenu={currency:"AFN",categories,items:rows.slice(0,q.limit).map(r=>({...r,groups:[]})),nextOffset:rows.length>q.limit?q.offset+q.limit:null};res.json(result);
}));
publicMenuRouter.get("/restaurants/:slug/menu/items/:id",endpoint(async(req,res)=>{
 const s=await scope(req.params.slug),id=req.params.id;if(!s||typeof id!=="string"||!id||id.length>100){missing(res);return;}
 const rows=await items(s).where(and(visible(s),eq(menuItem.id,id))).limit(1);
 if(!rows.length){missing(res);return;}res.json((await withGroups(s,rows))[0]);
}));
publicMenuRouter.get("/restaurants/:slug/menu/images/:id",endpoint(async(req,res)=>{
 const s=await scope(req.params.slug),id=req.params.id;if(!s||typeof id!=="string"||!id||id.length>100){missing(res);return;}
 const [image]=await db.select({key:menuImage.storageKey}).from(menuImage).innerJoin(menuItem,eq(menuItem.imageId,menuImage.id)).innerJoin(menuCategory,eq(menuItem.categoryId,menuCategory.id)).where(and(visible(s),eq(menuImage.id,id),eq(menuImage.tenantId,s.tenantId),eq(menuImage.locationId,s.locationId),eq(menuImage.contentType,"image/webp"))).limit(1);
 if(!image){missing(res);return;}
 const bytes=await loadMenuImage(image.key);res.setHeader("Content-Type","image/webp");res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");res.send(bytes);
}));
