import {CUISINES,PROVINCES,type Cuisine,type DirectoryHours,type DirectoryProfile} from "@dineflow/shared";
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const string=(v:unknown,max:number)=>typeof v==="string"&&v.trim().length<=max?v.trim():null;
const time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
export function validateHours(v:unknown):DirectoryHours|null{
 if(!Array.isArray(v)||v.length>7)return null;
 const result:DirectoryHours=[];
 for(const x of v){
  if(!record(x)||!Number.isInteger(x.day)||Number(x.day)<0||Number(x.day)>6||typeof x.open!=="string"||typeof x.close!=="string"||!time.test(x.open)||!time.test(x.close)||x.open===x.close||result.some(h=>h.day===x.day))return null;
  result.push({day:Number(x.day),open:x.open,close:x.close});
 }
 return result;
}
function imageUrl(v:unknown):string|null|undefined{
 if(v===null||v==="")return null;
 if(typeof v!=="string"||v.length>2048)return undefined;
 try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password?u.toString():undefined;}catch{return undefined;}
}
export function validateProfile(v:unknown):DirectoryProfile|null{
 if(!record(v)||Object.keys(v).some(k=>!["published","province","city","address","cuisine","description","coverUrl","logoUrl","hours"].includes(k)))return null;
 const province=string(v.province,60),city=string(v.city,80),address=string(v.address,250),coverUrl=imageUrl(v.coverUrl),logoUrl=imageUrl(v.logoUrl),hours=validateHours(v.hours);
 if(province===null||city===null||address===null||typeof v.published!=="boolean"||!CUISINES.includes(v.cuisine as Cuisine)||!record(v.description)||coverUrl===undefined||logoUrl===undefined||hours===null)return null;
 if(province&&!PROVINCES.includes(province as typeof PROVINCES[number]))return null;
 if(v.published&&(!province||!city||!address))return null;
 const description:Record<string,string>={};
 for(const [key,value] of Object.entries(v.description)){const cleaned=string(value,1000);if(!["en","fa-AF","ps-AF"].includes(key)||cleaned===null)return null;description[key]=cleaned;}
 return {published:v.published,province,city,address,cuisine:v.cuisine as Cuisine,description,coverUrl,logoUrl,hours};
}
export function kabulClock(now=new Date()){
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Kabul",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
 const get=(type:string)=>parts.find(p=>p.type===type)?.value??"";
 return {day:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(get("weekday")),time:get("hour")+":"+get("minute")};
}
export function isOpen(hours:DirectoryHours,now=new Date()):boolean|null{
 if(!hours.length)return null;
 const {day,time}=kabulClock(now),previous=(day+6)%7;
 return hours.some(h=>h.day===day&&(h.open<h.close?time>=h.open&&time<h.close:time>=h.open)||h.day===previous&&h.open>h.close&&time<h.close);
}
export function directoryQuery(query:Record<string,unknown>){
 const q=string(query.q??"",100),province=string(query.province??"",60),city=string(query.city??"",80),cuisine=string(query.cuisine??"",30);
 const offset=Number(query.offset??0),limit=Number(query.limit??20);
 if(q===null||province===null||city===null||cuisine===null||!Number.isInteger(offset)||offset<0||offset>10000||!Number.isInteger(limit)||limit<1||limit>50||province&&!PROVINCES.includes(province as typeof PROVINCES[number])||cuisine&&!CUISINES.includes(cuisine as Cuisine)||!["recommended","name",undefined].includes(query.sort as string|undefined)||!["true","false",undefined].includes(query.open as string|undefined))return null;
 return {q,province,city,cuisine,offset,limit,sort:query.sort==="name"?"name":"recommended",open:query.open==="true"};
}
