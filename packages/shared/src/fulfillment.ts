import type {Locale} from "./index";
export type FulfillmentMethod="pickup"|"delivery";
export type FulfillmentStatus="pending"|"preparing"|"ready"|"out_for_delivery"|"completed";
export type FulfillmentSettings={pickupEnabled:boolean;deliveryEnabled:boolean;deliveryFeeMinor:number;deliveryMinimumMinor:number;deliveryAreas:string[];pickupInstructions:string;fulfillmentVersion:number};
export type FulfillmentInput={method:FulfillmentMethod;phone:string;area:string;address:string};
export type FulfillmentDetails=FulfillmentInput&{pickupAddress:string;pickupInstructions:string};
export type FulfillmentQuote={method:FulfillmentMethod;feeMinor:number;totalMinor:number;details:FulfillmentDetails};
export const emptyFulfillmentInput:FulfillmentInput={method:"pickup",phone:"",area:"",address:""};
export const emptyFulfillmentSettings:FulfillmentSettings={pickupEnabled:false,deliveryEnabled:false,deliveryFeeMinor:0,deliveryMinimumMinor:0,deliveryAreas:[],pickupInstructions:"",fulfillmentVersion:1};
export function nextFulfillment(method:FulfillmentMethod|"legacy",status:FulfillmentStatus):FulfillmentStatus|null{
 if(method==="legacy"||status==="completed")return null;
 if(status==="pending")return "preparing";
 if(status==="preparing")return "ready";
 if(status==="ready")return method==="pickup"?"completed":"out_for_delivery";
 return method==="delivery"&&status==="out_for_delivery"?"completed":null;
}
export const fulfillmentCopy=(locale:Locale)=>({
 en:{title:"Pickup & delivery",pickup:"Pickup",delivery:"Delivery",legacy:"Earlier request",phone:"Contact phone",area:"Delivery area",address:"Delivery address and landmarks",select:"Select area",fee:"Delivery fee",minimum:"Minimum food subtotal",total:"Order total",instructions:"Pickup instructions",areas:"Delivery areas (one per line)",save:"Save fulfillment settings",pickupEnabled:"Allow pickup",deliveryEnabled:"Allow delivery",none:"No fulfillment method available. Ask the restaurant.",pending:"Awaiting preparation",preparing:"Preparing",ready:"Ready",out_for_delivery:"Out for delivery",completed:"Completed",advance:"Mark",notice:"Pay only as arranged with the restaurant. No online payment has been collected.",refresh:"Refresh options",required:"Enter a valid contact phone and, for delivery, select an area and enter the address."},
 "fa-AF":{title:"دریافت حضوری و ارسال",pickup:"دریافت حضوری",delivery:"ارسال",legacy:"درخواست قبلی",phone:"شماره تماس",area:"ساحه ارسال",address:"آدرس و نشانی دقیق",select:"انتخاب ساحه",fee:"هزینه ارسال",minimum:"حداقل مبلغ غذا",total:"مجموع سفارش",instructions:"راهنمای دریافت",areas:"ساحات ارسال (هر خط یک ساحه)",save:"ذخیره تنظیمات تحویل",pickupEnabled:"فعال‌سازی دریافت حضوری",deliveryEnabled:"فعال‌سازی ارسال",none:"شیوه تحویل موجود نیست. از رستورانت بپرسید.",pending:"در انتظار آماده‌سازی",preparing:"در حال آماده‌سازی",ready:"آماده",out_for_delivery:"در مسیر ارسال",completed:"تکمیل شده",advance:"تغییر به",notice:"پرداخت طبق هماهنگی رستورانت؛ پرداخت آنلاین انجام نشده است.",refresh:"تازه‌سازی گزینه‌ها",required:"شماره تماس معتبر و برای ارسال ساحه و آدرس را وارد کنید."},
 "ps-AF":{title:"اخیستل او رسول",pickup:"حضوري اخیستل",delivery:"رسول",legacy:"پخوانۍ غوښتنه",phone:"د اړیکې شمېره",area:"د رسولو سیمه",address:"پته او نښې",select:"سیمه وټاکئ",fee:"د رسولو لګښت",minimum:"د خوړو لږ تر لږه بیه",total:"د فرمایش مجموعه",instructions:"د اخیستلو لارښوونې",areas:"د رسولو سیمې (هره کرښه یوه سیمه)",save:"د سپارلو تنظیمات خوندي کړئ",pickupEnabled:"حضوري اخیستل فعالول",deliveryEnabled:"رسول فعالول",none:"د سپارلو لاره نشته. له رستورانت وپوښتئ.",pending:"د چمتووالي انتظار",preparing:"چمتو کېږي",ready:"چمتو",out_for_delivery:"د رسولو په لاره",completed:"بشپړ",advance:"بدلول",notice:"د رستورانت سره سم پیسې ورکړئ؛ آنلاین پیسې نه دي اخیستل شوې.",refresh:"غوراوي تازه کړئ",required:"سمه شمېره او د رسولو لپاره سیمه او پته ولیکئ."}
} as const)[locale];
export function validFulfillmentInput(input:FulfillmentInput){
 return /^\+?[0-9]{7,15}$/.test(input.phone.trim())&&(input.method==="pickup"||(input.method==="delivery"&&input.area.trim().length>0&&input.address.trim().length>=5&&input.address.length<=400));
}
