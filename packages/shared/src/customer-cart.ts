import type {Locale} from "./index";
import type {MenuName,PublicMenuItem} from "./public-menu";
export type CustomerSelection={groupId:string;version:number;optionIds:string[]};
export type CustomerCartLine={itemId:string;itemVersion:number;quantity:number;note:string;selections:CustomerSelection[]};
export type CustomerCartEntry={line:CustomerCartLine;name:MenuName;unitMinor:number;optionNames:MenuName[]};
export type CustomerCartQuote={currency:"AFN";subtotalMinor:number;lines:{itemId:string;itemVersion:number;quantity:number;note:string;itemNameFa:string;itemNamePs:string;itemNameEn:string;unitPriceMinor:number;lineTotalMinor:number;modifierSnapshot:{groupId:string;nameFa:string;namePs:string;nameEn:string;options:(MenuName&{id:string;deltaMinor:number})[]}[]}[];checkedAt:string;checkoutReviewed:boolean;orderCreated:false;orderToken?:string;ordersEnabled?:boolean;fulfillment?:import("./fulfillment").FulfillmentQuote};
export const CART_LIMIT=20;
export function makeCartEntry(item:PublicMenuItem,selected:Record<string,string[]>,quantity:number,note:string):CustomerCartEntry|null{
 if(item.soldOut||!Number.isInteger(quantity)||quantity<1||quantity>99||note.length>250||!Number.isInteger(item.version)||item.groups.length>12)return null;
 const selections:CustomerSelection[]=[],optionNames:MenuName[]=[];let unitMinor=item.priceMinor;
 for(const g of item.groups){const ids=selected[g.id]??[];if(ids.length<g.minSelections||ids.length>g.maxSelections||ids.length>10||new Set(ids).size!==ids.length)return null;
  for(const id of ids){const option=g.options.find(o=>o.id===id);if(!option)return null;unitMinor+=option.deltaMinor;optionNames.push({nameFa:option.nameFa,namePs:option.namePs,nameEn:option.nameEn});}
  selections.push({groupId:g.id,version:g.version,optionIds:[...ids].sort()});
 }
 if(Object.keys(selected).some(id=>!item.groups.some(g=>g.id===id))||!Number.isSafeInteger(unitMinor)||unitMinor<0||unitMinor*quantity>2_000_000_000)return null;
 return {line:{itemId:item.id,itemVersion:item.version,quantity,note:note.trim(),selections:selections.sort((a,b)=>a.groupId.localeCompare(b.groupId))},name:{nameFa:item.nameFa,namePs:item.namePs,nameEn:item.nameEn},unitMinor,optionNames};
}
export function cartKey(entry:CustomerCartEntry){const {quantity,...line}=entry.line;return JSON.stringify(line);}
export function addCartEntry(entries:CustomerCartEntry[],entry:CustomerCartEntry):CustomerCartEntry[]|null{
 const key=cartKey(entry),existing=entries.find(x=>cartKey(x)===key);
 if(existing){const quantity=existing.line.quantity+entry.line.quantity;if(quantity>99)return null;return entries.map(x=>x===existing?{...entry,line:{...entry.line,quantity}}:x);}
 return entries.length<CART_LIMIT?[...entries,entry]:null;
}
export function selectCartOption(selected:Record<string,string[]>,group:PublicMenuItem["groups"][number],id:string){
 if(!group.options.some(o=>o.id===id))return selected;
 const old=selected[group.id]??[];
 return {...selected,[group.id]:old.includes(id)?old.filter(x=>x!==id):group.maxSelections===1?[id]:old.length<group.maxSelections?[...old,id]:old};
}
export function readCart(raw:string|null):CustomerCartEntry[]{
 try{const data=JSON.parse(raw??"[]") as unknown;if(!Array.isArray(data)||data.length>CART_LIMIT)return [];
 const str=(v:unknown,max:number)=>typeof v==="string"&&v.length<=max;
 const name=(v:unknown):v is MenuName=>!!v&&typeof v==="object"&&["nameFa","namePs","nameEn"].every(k=>str((v as Record<string,unknown>)[k],500));
 const valid=(x:any)=>x&&name(x.name)&&Number.isSafeInteger(x.unitMinor)&&x.unitMinor>=0&&x.unitMinor<=2_000_000_000&&Array.isArray(x.optionNames)&&x.optionNames.length<=120&&x.optionNames.every(name)&&x.line&&str(x.line.itemId,100)&&x.line.itemId.length>0&&Number.isInteger(x.line.itemVersion)&&x.line.itemVersion>0&&Number.isInteger(x.line.quantity)&&x.line.quantity>=1&&x.line.quantity<=99&&str(x.line.note,250)&&Array.isArray(x.line.selections)&&x.line.selections.length<=12&&x.line.selections.every((g:any)=>g&&str(g.groupId,100)&&Number.isInteger(g.version)&&g.version>0&&Array.isArray(g.optionIds)&&g.optionIds.length<=10&&g.optionIds.every((v:unknown)=>str(v,100)));
 return data.every(valid)?data as CustomerCartEntry[]:[];
 }catch{return [];}
}
const copy={
 en:{cart:"Cart",add:"Add to cart",added:"Added to cart",quantity:"Quantity",note:"Item note (optional)",remove:"Remove",clear:"Clear cart",empty:"Your cart is empty",subtotal:"Estimated food subtotal",review:"Review checkout",quote:"Check current prices",verified:"Prices checked",stale:"Menu or prices changed. Remove affected items and add them again from the menu.",limit:"Cart limit reached or invalid options.",required:"Select the required options.",signIn:"Sign in with a verified customer account to review checkout.",account:"Customer account",pending:"Checkout review only — no order has been placed or payment taken. Delivery, fees and final ordering will be enabled later.",error:"Unable to validate cart. Please try again.",back:"Continue browsing",busy:"Checking…",storage:"Cart could not be saved on this device.",total:"Food subtotal (AFN)",options:"Options"},
 "fa-AF":{cart:"سبد خرید",add:"افزودن به سبد",added:"به سبد افزوده شد",quantity:"تعداد",note:"یادداشت غذا (اختیاری)",remove:"حذف",clear:"خالی کردن سبد",empty:"سبد شما خالی است",subtotal:"جمع تخمینی غذا",review:"بررسی نهایی سبد",quote:"بررسی قیمت‌های فعلی",verified:"قیمت‌ها بررسی شد",stale:"منو یا قیمت تغییر کرده است. غذاهای تغییر یافته را حذف و دوباره اضافه کنید.",limit:"محدودیت سبد یا گزینه‌های نامعتبر.",required:"گزینه‌های لازم را انتخاب کنید.",signIn:"برای بررسی نهایی با حساب مشتری تأیید شده وارد شوید.",account:"حساب مشتری",pending:"فقط بررسی سبد — سفارش ثبت و پرداخت انجام نشده است. هزینه‌ها، تحویل و ثبت نهایی بعداً فعال می‌شوند.",error:"بررسی سبد ناکام شد. دوباره کوشش کنید.",back:"ادامه مشاهده منو",busy:"در حال بررسی…",storage:"سبد در دستگاه ذخیره نشد.",total:"جمع غذا (افغانی)",options:"گزینه‌ها"},
 "ps-AF":{cart:"د پېرودلو ټوکرۍ",add:"ټوکرۍ ته زیات کړئ",added:"ټوکرۍ ته زیات شو",quantity:"شمېر",note:"د خوړو یادښت (اختیاري)",remove:"لرې کول",clear:"ټوکرۍ تشول",empty:"ټوکرۍ تشه ده",subtotal:"د خوړو اټکلي مجموعه",review:"د ټوکرۍ وروستۍ کتنه",quote:"اوسنۍ بیې وګورئ",verified:"بیې وکتل شوې",stale:"مېنو یا بیې بدلې شوې. بدل شوي خواړه لرې او بیا زیات کړئ.",limit:"د ټوکرۍ حد یا ناسم غوراوي.",required:"اړین غوراوي وټاکئ.",signIn:"د وروستۍ کتنې لپاره تایید شوي حساب ته ننوځئ.",account:"د پېرودونکي حساب",pending:"یوازې کتنه — فرمایش نه دی ثبت شوی او پیسې نه دي اخیستل شوې. سپارل، لګښتونه او فرمایش وروسته فعالېږي.",error:"ټوکرۍ ونه کتل شوه. بیا هڅه وکړئ.",back:"مېنو ته دوام",busy:"کتل کېږي…",storage:"ټوکرۍ په وسیله کې خوندي نه شوه.",total:"د خوړو مجموعه (افغانۍ)",options:"غوراوي"}
} as const;
export const cartCopy=(locale:Locale)=>copy[locale];
