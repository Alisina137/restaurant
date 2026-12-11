import type {Locale} from "./index";
export type MenuName={nameFa:string;namePs:string;nameEn:string};
export type PublicMenuCategory=MenuName&{id:string};
export type PublicMenuOption=MenuName&{id:string;deltaMinor:number};
export type PublicMenuGroup=MenuName&{id:string;version:number;minSelections:number;maxSelections:number;options:PublicMenuOption[]};
export type PublicMenuItem=MenuName&{id:string;version:number;categoryId:string;description:string;allergens:string[];priceMinor:number;soldOut:boolean;preparationMinutes:number|null;imageId:string|null;groups:PublicMenuGroup[]};
export type PublicMenu={currency:"AFN";categories:PublicMenuCategory[];items:PublicMenuItem[];nextOffset:number|null};
export function menuName(v:MenuName,l:Locale){return (l==="en"?v.nameEn:l==="ps-AF"?v.namePs:v.nameFa)||v.nameFa||v.nameEn||v.namePs;}
export function menuPrice(minor:number,locale:Locale){return new Intl.NumberFormat(locale==="en"?"en-US":locale,{maximumFractionDigits:2}).format(minor/100)+" AFN";}
const copy={
 en:{menu:"Menu",about:"About",search:"Search dishes",all:"All categories",available:"Available",soldOut:"Sold out",availableOnly:"Available only",empty:"No dishes found",loading:"Loading menu…",error:"Menu unavailable. Try again.",retry:"Retry",more:"Load more",allergens:"Listed allergens",noneListed:"Not listed — ask the restaurant",prep:"Preparation (min)",options:"Options",choose:"Choose",details:"Dish details",back:"Back",browseOnly:"Browse menu — ordering will be available in a later release.",refresh:"Refresh",notFound:"Restaurant unavailable",price:"Price"},
 "fa-AF":{menu:"منو",about:"درباره",search:"جستجوی غذا",all:"همه دسته‌ها",available:"موجود",soldOut:"تمام شده",availableOnly:"فقط موجود",empty:"غذایی یافت نشد",loading:"بارگذاری منو…",error:"منو در دسترس نیست. دوباره کوشش کنید.",retry:"تلاش دوباره",more:"نمایش بیشتر",allergens:"مواد حساسیت‌زا",noneListed:"درج نشده — از رستورانت بپرسید",prep:"زمان آماده‌سازی (دقیقه)",options:"گزینه‌ها",choose:"انتخاب",details:"جزئیات غذا",back:"بازگشت",browseOnly:"مشاهده منو — سفارش در نسخه بعدی فعال می‌شود.",refresh:"تازه‌سازی",notFound:"رستورانت در دسترس نیست",price:"قیمت"},
 "ps-AF":{menu:"مېنو",about:"په اړه",search:"خواړه ولټوئ",all:"ټولې برخې",available:"شته",soldOut:"خلاص شوي",availableOnly:"یوازې شته",empty:"خواړه ونه موندل شول",loading:"مېنو بارېږي…",error:"مېنو نشته. بیا هڅه وکړئ.",retry:"بیا هڅه",more:"نور وګورئ",allergens:"حساسیت لرونکي مواد",noneListed:"نه دي لیکل شوي — له رستورانت وپوښتئ",prep:"د چمتو کولو وخت (دقیقې)",options:"غوراوي",choose:"غوره کړئ",details:"د خوړو جزئیات",back:"بېرته",browseOnly:"مېنو وګورئ — فرمایش په راتلونکې نسخه کې فعالېږي.",refresh:"تازه کول",notFound:"رستورانت نشته",price:"بیه"}
} as const;
export const publicMenuCopy=(locale:Locale)=>copy[locale];
