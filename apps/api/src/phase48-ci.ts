import "dotenv/config";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {and,eq,inArray,count} from "drizzle-orm";
import sharp from "sharp";
import {db,pool} from "./db";
import {tenant,location,restaurantPublicProfile,menuCategory,menuItem,menuImage,menuItemGroup,menuModifierGroup,menuModifierOption,user,orderRound} from "./schema";
import {legacyFixtureMode} from "./restaurant-provisioning-policy";
import {storeMenuImage,removeMenuImage} from "./media-storage";
import {emptyDirectoryProfile,type PublicMenu,type PublicMenuItem,type CustomerCartQuote} from "@dineflow/shared";
if(!legacyFixtureMode())throw new Error("Disposable CI database required");
const root=process.env.E2E_API_URL??"http://localhost:4000";
async function get(path:string){return fetch(root+path);}
async function post(path:string,body:unknown,cookie?:string){return fetch(root+path,{method:"POST",headers:{"Content-Type":"application/json",Origin:"http://localhost:3000",...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});}
async function signIn(email:string,password:string){for(let i=0;i<6;i++){const r=await post("/api/auth/sign-in/email",{email,password});if(r.status===429){await new Promise(r=>setTimeout(r,11000));continue;}assert.equal(r.status,200);return r.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ");}throw Error("Sign-in throttled");}
const uid=()=>randomUUID();
async function main(){
 const id=uid(),foreign=uid(),loc=uid(),foreignLoc=uid(),slug="p48-"+id.slice(0,12),otherSlug="p48-"+foreign.slice(0,12);
 const category=uid(),hiddenCategory=uid(),foreignCategory=uid(),item=uid(),sold=uid(),draft=uid(),archived=uid(),hidden=uid(),foreignItem=uid(),group=uid(),foreignGroup=uid(),image=uid(),hiddenImage=uid(),foreignImage=uid();
 const imageKey=uid()+".webp",imageBytes=await sharp({create:{width:16,height:16,channels:3,background:"#b48c55"}}).webp().toBuffer();
 const base="/api/public/restaurants/"+slug+"/menu",other="/api/public/restaurants/"+otherSlug+"/menu";
 await storeMenuImage(imageKey,imageBytes);
 try{
  await db.insert(tenant).values([{id,slug,name:"Public Menu CI"},{id:foreign,slug:otherSlug,name:"Foreign Menu CI"}]);
  await db.insert(location).values([{id:loc,tenantId:id,name:"Main",city:"Kabul"},{id:foreignLoc,tenantId:foreign,name:"Other",city:"Kabul"}]);
  await db.insert(restaurantPublicProfile).values([{tenantId:id,...emptyDirectoryProfile,published:false},{tenantId:foreign,...emptyDirectoryProfile,published:true}]);
  await db.insert(menuCategory).values([{id:category,tenantId:id,locationId:loc,nameFa:"آزمایش",nameEn:"Published",published:true},{id:hiddenCategory,tenantId:id,locationId:loc,nameFa:"پنهان",published:false},{id:foreignCategory,tenantId:foreign,locationId:foreignLoc,nameFa:"دیگر",published:true}]);
  await db.insert(menuImage).values([{id:image,tenantId:id,locationId:loc,storageKey:imageKey,contentType:"image/webp",byteLength:imageBytes.length},{id:hiddenImage,tenantId:id,locationId:loc,storageKey:uid()+".webp",contentType:"image/webp",byteLength:12},{id:foreignImage,tenantId:foreign,locationId:foreignLoc,storageKey:uid()+".webp",contentType:"image/webp",byteLength:12}]);
  const common={tenantId:id,locationId:loc,categoryId:category,nameFa:"برگر",namePs:"برګر",nameEn:"Burger",priceMinor:12500,published:true,description:"Test dish",allergens:["wheat"],sku:null,preparationMinutes:12};
  await db.insert(menuItem).values([{...common,id:item,imageId:image,sku:"PRIVATE-SKU"},{...common,id:sold,nameEn:"Sold Burger",soldOut:true,sortOrder:2},{...common,id:draft,nameEn:"Draft Burger",published:false,imageId:hiddenImage},{...common,id:archived,nameEn:"Archived Burger",archivedAt:new Date()},{...common,id:hidden,categoryId:hiddenCategory,nameEn:"Hidden category"},{...common,id:foreignItem,tenantId:foreign,locationId:foreignLoc,categoryId:foreignCategory,imageId:foreignImage,nameEn:"Foreign Burger"}]);
  await db.insert(menuModifierGroup).values([{id:group,tenantId:id,locationId:loc,nameFa:"اندازه",nameEn:"Size",minSelections:1,maxSelections:1},{id:foreignGroup,tenantId:foreign,locationId:foreignLoc,nameFa:"پنهان"}]);
  await db.insert(menuModifierOption).values([{id:uid(),groupId:group,nameFa:"بزرگ",nameEn:"Large",deltaMinor:2500},{id:uid(),groupId:group,nameFa:"غیرفعال",active:false}]);
  await db.insert(menuItemGroup).values([{itemId:item,groupId:group},{itemId:item,groupId:foreignGroup}]);
  assert.equal((await get(base)).status,404);assert.equal((await get(base+"/images/"+image)).status,404);
  await db.update(restaurantPublicProfile).set({published:true}).where(eq(restaurantPublicProfile.tenantId,id));
  const list=await get(base);assert.equal(list.status,200,await list.clone().text());const data=await list.json() as PublicMenu;
  assert.equal(data.currency,"AFN");assert.deepEqual(data.categories.map(c=>c.id),[category]);assert.deepEqual(data.items.map(i=>i.id),[item,sold]);
  assert.ok(data.items[1]?.soldOut);assert.equal(data.items[0]?.priceMinor,12500);assert.ok(!("sku" in data.items[0]!)&&!("tenantId" in data.items[0]!)&&!("storageKey" in data.items[0]!));
  const one=await (await get(base+"?limit=1")).json() as PublicMenu;assert.equal(one.items.length,1);assert.equal(one.nextOffset,1);
  const next=await (await get(base+"?limit=1&offset=1")).json() as PublicMenu;assert.equal(next.items[0]?.id,sold);
  assert.equal((await (await get(base+"?available=true")).json() as PublicMenu).items.length,1);
  assert.equal((await (await get(base+"?q="+encodeURIComponent("برګر"))).json() as PublicMenu).items.length,2);
  assert.equal((await (await get(base+"?category="+foreignCategory)).json() as PublicMenu).items.length,0);
  for(const query of ["limit=51","offset=-1","q=a&q=b","available=invalid"])assert.equal((await get(base+"?"+query)).status,400);
  const detail=await get(base+"/items/"+item);assert.equal(detail.status,200);const dish=await detail.json() as PublicMenuItem;assert.equal(dish.groups.length,1);assert.equal(dish.groups[0]?.options.length,1);assert.equal(dish.groups[0]?.options[0]?.deltaMinor,2500);
  for(const x of [draft,archived,hidden,foreignItem])assert.equal((await get(base+"/items/"+x)).status,404);
  assert.equal((await get(other+"/items/"+item)).status,404);
  const photo=await get(base+"/images/"+image);assert.equal(photo.status,200);assert.equal(photo.headers.get("content-type"),"image/webp");assert.deepEqual(Buffer.from(await photo.arrayBuffer()),imageBytes);
  for(const x of [hiddenImage,foreignImage])assert.equal((await get(base+"/images/"+x)).status,404);
  assert.equal((await get(other+"/images/"+image)).status,404);
  // Phase 49: reuse the isolated public-menu fixtures and enforce the real order-pricing rules.
  const quotePath=base+"/cart/quote",reviewPath=base+"/cart/review";
  const selection={groupId:group,version:dish.groups[0]!.version,optionIds:[dish.groups[0]!.options[0]!.id]};
  const line={itemId:item,itemVersion:dish.version,quantity:2,note:"No onions",selections:[selection]};
  assert.equal((await post(quotePath,{lines:[line]})).status,409,"Corrupt foreign group attachment must fail closed");
  await db.delete(menuItemGroup).where(and(eq(menuItemGroup.itemId,item),eq(menuItemGroup.groupId,foreignGroup)));
  const quote=await post(quotePath,{lines:[line]});assert.equal(quote.status,200,await quote.clone().text());const priced=await quote.json() as CustomerCartQuote;
  assert.equal(priced.subtotalMinor,30000);assert.equal(priced.lines[0]?.unitPriceMinor,15000);assert.equal(priced.checkoutReviewed,false);assert.equal(priced.orderCreated,false);
  for(const body of [{lines:[]},{lines:[{...line,priceMinor:1}]},{lines:[{...line,quantity:0}]},{lines:[{...line,quantity:100}]},{lines:[{...line,selections:[{...selection,optionIds:[selection.optionIds[0],selection.optionIds[0]]}]}]},{lines:Array.from({length:21},()=>line)}])assert.equal((await post(quotePath,body)).status,400);
  for(const changed of [{...line,itemVersion:line.itemVersion+1},{...line,selections:[]},{...line,selections:[{...selection,optionIds:["unknown"]}]},{...line,selections:[{...selection,version:selection.version+1}]},{...line,itemId:sold,selections:[]},{...line,itemId:foreignItem,selections:[]},{...line,itemId:draft,selections:[]}])assert.equal((await post(quotePath,{lines:[changed]})).status,409);
  assert.equal((await post(other+"/cart/quote",{lines:[line]})).status,409);
  assert.equal((await post(reviewPath,{lines:[line]})).status,401);
  const staff=await signIn(process.env.DEMO_PLATFORM_EMAIL!,process.env.DEMO_PASSWORD!);
  assert.equal((await post(reviewPath,{lines:[line]},staff)).status,403);
  const email="p49-"+uid()+"@example.test",password="P49CustomerPassword!2026";
  const registration=await post("/api/customer/register",{name:"Cart CI",email,username:"p49_"+uid().replace(/-/g,"").slice(0,20),password});assert.equal(registration.status,201);
  await db.update(user).set({emailVerified:true}).where(eq(user.email,email));
  const customer=await signIn(email,password),review=await post(reviewPath,{lines:[line]},customer);assert.equal(review.status,200,await review.clone().text());
  const reviewed=await review.json() as CustomerCartQuote;assert.equal(reviewed.checkoutReviewed,true);assert.equal(reviewed.orderCreated,false);assert.equal(reviewed.subtotalMinor,30000);
  const [orders]=await db.select({n:count()}).from(orderRound).where(eq(orderRound.tenantId,id));assert.equal(orders?.n,0);
  await db.update(menuItem).set({priceMinor:13000,version:dish.version+1}).where(eq(menuItem.id,item));assert.equal((await post(quotePath,{lines:[line]})).status,409);
  console.info("PASS P49: server-authoritative pricing, required selections, versions, quantity bounds, customer-only review, no order creation.");
  await db.update(tenant).set({status:"suspended"}).where(eq(tenant.id,id));assert.equal((await get(base)).status,404);assert.equal((await get(base+"/items/"+item)).status,404);assert.equal((await post(quotePath,{lines:[line]})).status,404);
  await db.update(tenant).set({status:"active"}).where(eq(tenant.id,id));
  await db.update(restaurantPublicProfile).set({published:false}).where(eq(restaurantPublicProfile.tenantId,id));assert.equal((await get(base+"/images/"+image)).status,404);assert.equal((await post(quotePath,{lines:[line]})).status,404);
  console.info("PASS P48: public menu filtering, paging, prices, item options, media and strict tenant/publication isolation.");
 }finally{
  // Only these uniquely generated fixtures are removed in disposable CI.
  await db.transaction(async tx=>{
   await tx.delete(menuItemGroup).where(inArray(menuItemGroup.itemId,[item,sold,draft,archived,hidden,foreignItem]));
   await tx.delete(menuModifierOption).where(inArray(menuModifierOption.groupId,[group,foreignGroup]));
   await tx.delete(menuItem).where(inArray(menuItem.tenantId,[id,foreign]));
   await tx.delete(menuImage).where(inArray(menuImage.tenantId,[id,foreign]));
   await tx.delete(menuModifierGroup).where(inArray(menuModifierGroup.tenantId,[id,foreign]));
   await tx.delete(menuCategory).where(inArray(menuCategory.tenantId,[id,foreign]));
   await tx.delete(restaurantPublicProfile).where(inArray(restaurantPublicProfile.tenantId,[id,foreign]));
   await tx.delete(location).where(inArray(location.tenantId,[id,foreign]));
   await tx.delete(tenant).where(inArray(tenant.id,[id,foreign]));
  }).finally(()=>removeMenuImage(imageKey).catch(()=>undefined));
 }
}
main().then(()=>pool.end()).catch(async e=>{console.error(e);await pool.end();process.exitCode=1;});
