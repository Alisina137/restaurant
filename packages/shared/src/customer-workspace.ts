import type {Locale} from "./index";
export const customerTabs=["customer-explore","customer-my-orders","customer-bookings","customer-favorites","customer-profile"] as const;
export type CustomerTab=typeof customerTabs[number];
export const customerTabPaths={
 "customer-explore":"/(customer)/customer-explore","customer-my-orders":"/(customer)/customer-my-orders","customer-bookings":"/(customer)/customer-bookings","customer-favorites":"/(customer)/customer-favorites","customer-profile":"/(customer)/customer-profile"
} as const;
export type CustomerAccess="checking"|"guest"|"customer"|"denied"|"unavailable";
export function customerAccess(sessionUserId:string|null,identity?:{role:string;user:{id:string}},status?:number):CustomerAccess{
 if(!sessionUserId)return "guest";
 if(identity)return identity.role==="customer"&&identity.user.id===sessionUserId?"customer":"denied";
 if(status===401)return "guest";
 if(status===403)return "denied";
 return "unavailable";
}
export function recoveryDestination(audience:unknown){return audience==="customer"?"/customer-account":"/sign-in";}
const copy={
 en:{explore:"Explore",orders:"Orders",bookings:"Reservations",favorites:"Favorites",account:"Account",guest:"Sign in to see your personal activity.",denied:"This session is not a customer account. Return to your workspace to switch accounts.",unavailable:"Could not verify your account. Try again.",retry:"Retry",home:"Return to start",continue:"Continue exploring",back:"Back",signOut:"Sign out of this account?",updates:"Order updates are available in Orders.",cart:"Each restaurant has its own cart."},
 "fa-AF":{explore:"رستورانت‌ها",orders:"سفارش‌ها",bookings:"رزروها",favorites:"علاقه‌مندی‌ها",account:"حساب",guest:"برای مشاهده فعالیت‌های خود وارد حساب شوید.",denied:"این جلسه حساب مشتری نیست. برای تغییر حساب به فضای کاری برگردید.",unavailable:"تأیید حساب ناکام شد. دوباره تلاش کنید.",retry:"تلاش دوباره",home:"بازگشت به آغاز",continue:"ادامه جستجو",back:"بازگشت",signOut:"از این حساب خارج شوید؟",updates:"اعلان‌های سفارش در بخش سفارش‌ها است.",cart:"هر رستورانت سبد خرید جداگانه دارد."},
 "ps-AF":{explore:"رستورانتونه",orders:"فرمایشونه",bookings:"ریزرفونه",favorites:"خوښ شوي",account:"حساب",guest:"د خپلو فعالیتونو لپاره حساب ته ننوځئ.",denied:"دا د پېرودونکي حساب نه دی. د حساب بدلولو لپاره خپل کاري ځای ته لاړ شئ.",unavailable:"حساب تایید نه شو. بیا هڅه وکړئ.",retry:"بیا هڅه",home:"پیل ته ستنېدل",continue:"لټون ته دوام ورکړئ",back:"بېرته",signOut:"له دې حسابه ووځئ؟",updates:"د فرمایش خبرتیاوې د فرمایشونو په برخه کې دي.",cart:"هر رستورانت خپل جلا ټوکرۍ لري."}
} as const;
export function customerWorkspaceCopy(locale:Locale){return copy[locale];}

export const customerWebPaths={explore:"/restaurants",orders:"/customer/orders",bookings:"/customer/reservations",favorites:"/customer/favorites",account:"/customer"} as const;
export type CustomerWebTab=keyof typeof customerWebPaths;
export function customerWebTab(path:string):CustomerWebTab{
 if(path==="/customer/orders")return "orders";if(path==="/customer/reservations")return "bookings";if(path==="/customer/favorites")return "favorites";if(path==="/customer")return "account";return "explore";
}
export function customerWebReturn(restaurant:unknown,next:unknown):string{
 if(typeof restaurant==="string"&&/^[a-z0-9-]{3,48}$/.test(restaurant))return "/restaurants/"+restaurant+"?cart=1";
 if(typeof next==="string"&&[customerWebPaths.orders,customerWebPaths.bookings,customerWebPaths.favorites].some(p=>p===next))return next;return customerWebPaths.explore;
}
export function webRecoveryDestination(audience:unknown){return audience==="customer"?"/customer":"/login";}
