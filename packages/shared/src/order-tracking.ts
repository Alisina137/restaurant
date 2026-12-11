import type {Locale} from "./index";
import {onlineOrderCopy,type OnlineOrderStatus} from "./online-orders";
import {fulfillmentCopy,type FulfillmentStatus} from "./fulfillment";

export type OrderUpdate={id:string;orderId:string;restaurantName:string;status:OnlineOrderStatus;fulfillmentStatus:FulfillmentStatus|null;createdAt:string};
export type OrderUpdates={updates:OrderUpdate[]};
export function orderUpdateLabel(event:OrderUpdate,locale:Locale){
 return event.fulfillmentStatus&&event.status==="accepted"?fulfillmentCopy(locale)[event.fulfillmentStatus]:onlineOrderCopy(locale)[event.status];
}
// Order transitions are versioned by the server. Sequence by lifecycle, not
// transaction start timestamps (which can tie or precede a committed transition).
export function orderTimeline(updates:readonly OrderUpdate[]):OrderUpdate[]{
 const rank=(e:OrderUpdate)=>e.status==="submitted"?0:e.status==="rejected"||e.status==="cancelled"?1:e.fulfillmentStatus==="preparing"?2:e.fulfillmentStatus==="ready"?3:e.fulfillmentStatus==="out_for_delivery"?4:e.fulfillmentStatus==="completed"?5:1;
 return [...updates].sort((a,b)=>rank(a)-rank(b)||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
}
export const trackingCopy=(locale:Locale)=>({
 en:{updates:"Order notifications",timeline:"Order tracking",track:"Track order",close:"Close tracking",empty:"No order updates yet.",latest:"Latest 20 updates · refreshes while this screen is open",stale:"Updates could not be refreshed. Try again.",sync:"Last checked",refresh:"Refresh updates",unavailable:"Tracking unavailable. Sign in with the correct account.",notice:"Status is reported by the restaurant, not live GPS. Notifications are in-app only.",loading:"Checking updates…"},
 "fa-AF":{updates:"اعلان‌های سفارش",timeline:"پیگیری سفارش",track:"پیگیری سفارش",close:"بستن پیگیری",empty:"هنوز تغییری در سفارش نیست.",latest:"۲۰ تغییر اخیر · هنگام باز بودن صفحه تازه می‌شود",stale:"تازه‌سازی ناکام شد. دوباره تلاش کنید.",sync:"آخرین بررسی",refresh:"تازه‌سازی اعلان‌ها",unavailable:"پیگیری در دسترس نیست. با حساب درست وارد شوید.",notice:"وضعیت توسط رستورانت گزارش می‌شود، نه موقعیت زنده. اعلان‌ها فقط در برنامه هستند.",loading:"در حال بررسی…"},
 "ps-AF":{updates:"د فرمایش خبرتیاوې",timeline:"د فرمایش تعقیب",track:"فرمایش تعقیب کړئ",close:"تعقیب بند کړئ",empty:"لا د فرمایش بدلون نشته.",latest:"وروستي ۲۰ بدلونونه · د پردې پرانیستې پر مهال تازه کېږي",stale:"تازه کول ناکام شول. بیا هڅه وکړئ.",sync:"وروستۍ کتنه",refresh:"خبرتیاوې تازه کړئ",unavailable:"تعقیب نشته. په سم حساب ننوځئ.",notice:"حالت رستورانت راپوروي، ژوندی GPS نه دی. خبرتیاوې یوازې په اپ کې دي.",loading:"کتل کېږي…"}
} as const)[locale];
