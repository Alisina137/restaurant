import type {Locale} from "./index";
export type MobileWaiterState="checking"|"guest"|"ready"|"activation"|"denied"|"unavailable";
export function mobileWaiterState(id:string|null,context?:{role:string;user:{id:string};needsActivation?:boolean},status?:number,code?:string):MobileWaiterState{
 if(!id)return "guest";
 if(context){if(context.role!=="waiter"||context.user?.id!==id)return "denied";return context.needsActivation?"activation":"ready";}
 if(status===401)return "guest";if(status===403)return "denied";if(status===428)return code==="ACTIVATION_REQUIRED"?"activation":"denied";return "unavailable";
}
export function mobileWaiterMayMount(state:MobileWaiterState,activation=false){return activation?state==="activation":state==="ready";}
const copy={
 en:{title:"Welcome to DineFlow",choose:"Choose how you want to use DineFlow.",customer:"Customer",customerHint:"Discover restaurants, order food and reserve tables.",waiter:"Waiter",waiterHint:"Sign in with your assigned restaurant credentials.",webOnly:"Owners, managers, cashiers, kitchen staff and platform administrators use the web workspace.",denied:"This account cannot access this mobile workspace.",switchAccount:"Switch account",signOutFailed:"Could not sign out. Please try again.",checking:"Verifying access",activation:"Activate your waiter account",back:"Back to start"},
 "fa-AF":{title:"به داین‌فلو خوش آمدید",choose:"روش استفاده از داین‌فلو را انتخاب کنید.",customer:"مشتری",customerHint:"رستورانت‌ها را پیدا کنید، غذا سفارش دهید و میز رزرو کنید.",waiter:"خدمتگار",waiterHint:"با مشخصات حساب رستورانت تعیین‌شده وارد شوید.",webOnly:"مالک، مدیر، صندوقدار، آشپزخانه و مدیر پلتفرم از نسخه وب استفاده می‌کنند.",denied:"این حساب اجازه ورود به این بخش موبایل را ندارد.",switchAccount:"تغییر حساب",signOutFailed:"خروج از حساب ناکام شد. دوباره تلاش کنید.",checking:"بررسی دسترسی",activation:"حساب خدمتگار را فعال کنید",back:"بازگشت به آغاز"},
 "ps-AF":{title:"ډاین فلو ته ښه راغلاست",choose:"د ډاین فلو د کارولو لاره وټاکئ.",customer:"پېرودونکی",customerHint:"رستورانتونه ومومئ، خواړه فرمایش او مېز ریزرف کړئ.",waiter:"خدمتګار",waiterHint:"د ټاکل شوي رستورانت په حساب ننوځئ.",webOnly:"مالک، مدیر، صندوقدار، پخلنځی او د پلاتفورم مدیر ویب نسخه کاروي.",denied:"دا حساب دې موبایل برخې ته لاسرسی نه لري.",switchAccount:"حساب بدل کړئ",signOutFailed:"له حسابه وتل ناکام شول. بیا هڅه وکړئ.",checking:"لاسرسی تاییدېږي",activation:"د خدمتګار حساب فعال کړئ",back:"پیل ته ستنېدل"}
} as const;
export function mobileEntryCopy(locale:Locale){return copy[locale];}
