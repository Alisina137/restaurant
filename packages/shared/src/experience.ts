import type {Locale} from "./index";
/** Coalesce overlapping verification requests, never cache a successful identity. */
export function createReadFlight(){
 let current:AbortController|undefined;
 return {
  start(){if(current)return null;current=new AbortController();return current;},
  cancel(){const previous=current;current=undefined;previous?.abort();},
  finish(ticket:AbortController){if(current===ticket)current=undefined;},
  isCurrent(ticket:AbortController){return current===ticket&&!ticket.signal.aborted;}
 };
}
/** The newest completed observation wins; deliberate cancellation is neutral. */
export function createConnectionObservations(){
 let issued=0,settled=0;
 return {start:()=>++issued,accept(sequence:number,cancelled=false){if(cancelled||sequence<=settled)return false;settled=sequence;return true;}};
}
/** Hydration must never replace an explicit language choice, and writes stay ordered. */
export function createLocalePreference(write:(locale:Locale)=>Promise<void>){
 let chosen=false,tail=Promise.resolve();
 return {mayHydrate:()=>!chosen,choose(locale:Locale){chosen=true;tail=tail.catch(()=>{}).then(()=>write(locale));return tail;}};
}
const en={mobileTitle:"Waiter mobile access",mobileBody:"Use the DineFlow app on your phone to access your assigned restaurant.",returnLogin:"Return to sign in",operations:"Restaurant operations",restaurantCode:"Restaurant code",username:"Username or existing email",notifications:"Notifications",language:"Language",setupProgress:"Setup progress"} as const;
type ExperienceCopy={ [K in keyof typeof en]:string };
const fa:ExperienceCopy={mobileTitle:"دسترسی موبایل گارسون",mobileBody:"برای دسترسی به رستورانت تعیین‌شده، از اپلیکیشن داین‌فلو در موبایل خود استفاده کنید.",returnLogin:"بازگشت به ورود",operations:"مدیریت رستورانت",restaurantCode:"کد رستورانت",username:"نام کاربری یا ایمیل قبلی",notifications:"اعلان‌ها",language:"زبان",setupProgress:"پیشرفت راه‌اندازی"};
const ps:ExperienceCopy={mobileTitle:"د ګارسون موبایل لاسرسی",mobileBody:"خپل ټاکل شوي رستورانت ته د لاسرسي لپاره په موبایل کې د ډاین‌فلو اپ وکاروئ.",returnLogin:"ننوتلو ته ستنېدل",operations:"د رستورانت چارې",restaurantCode:"د رستورانت کوډ",username:"کارن نوم یا پخوانی برېښنالیک",notifications:"خبرتیاوې",language:"ژبه",setupProgress:"د تنظیم پرمختګ"};
export function experienceCopy(locale:Locale):ExperienceCopy{return locale==="en"?en:locale==="ps-AF"?ps:fa;}
