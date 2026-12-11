import type {Locale} from "./index";
export type Review={id:string;rating:number;comment:string;updatedAt:string};
export type OwnReview=Review&{status:"published"|"hidden"|"withdrawn";version:number};
export type ReviewPage={reviews:Review[];average:number|null;count:number;nextOffset:number|null};
export type ReputationState={favorite:boolean;eligible:boolean;review:OwnReview|null};
export type Favorite={slug:string;name:string;province:string;city:string};
export type FavoritePage={favorites:Favorite[];nextOffset:number|null};
export type ModerationReview=OwnReview&{restaurantName:string;reports:number;reasons:string[]};
export type ModerationPage={reviews:ModerationReview[];nextOffset:number|null};
export function validReview(rating:number,comment:string){return Number.isInteger(rating)&&rating>=1&&rating<=5&&typeof comment==="string"&&comment.trim().length<=1000;}
export function ratingText(average:number|null|undefined,count:number|undefined,locale:Locale){return count&&average!=null?average.toLocaleString(locale,{minimumFractionDigits:1,maximumFractionDigits:1})+" / 5 ("+count.toLocaleString(locale)+")":reputationCopy(locale).unrated;}
const keys=["reviews","rating","comment","save","remove","favorite","unfavorite","favorites","unrated","verified","eligible","login","refresh","more","empty","error","report","reason","reported","hidden","withdrawn","published","moderation","hide","restore","confirm","back","loading","mine"] as const;
const labels={
 en:["Reviews","Rating (1–5)","Review (optional; no personal information)","Save review","Withdraw review","Add to favorites","Remove from favorites","Favorites","Not rated yet","Verified customer","Only customers with a completed order or reservation can review.","Customer account","Refresh","Load more","Nothing here yet","Action failed. Refresh and retry.","Report review","Report reason","Report submitted","Hidden by moderation","Withdrawn","Published","Review moderation","Hide review","Restore review","Confirm this action?","Back","Loading…","Your review"],
 "fa-AF":["دیدگاه‌ها","امتیاز (۱–۵)","دیدگاه (اختیاری؛ بدون معلومات شخصی)","ذخیره دیدگاه","حذف دیدگاه","افزودن به علاقه‌مندی‌ها","حذف از علاقه‌مندی‌ها","علاقه‌مندی‌ها","هنوز امتیازی ندارد","مشتری تأیید شده","فقط مشتری با سفارش یا رزرو تکمیل شده می‌تواند دیدگاه بدهد.","حساب مشتری","تازه‌سازی","نمایش بیشتر","هنوز موردی نیست","عملیات ناکام شد. دوباره تلاش کنید.","گزارش دیدگاه","دلیل گزارش","گزارش ارسال شد","پنهان توسط مدیریت","حذف شده","نشر شده","مدیریت دیدگاه‌ها","پنهان کردن","بازگرداندن دیدگاه","این عملیات تأیید شود؟","بازگشت","در حال بارگذاری…","دیدگاه شما"],
 "ps-AF":["نظرونه","نمره (۱–۵)","نظر (اختیاري؛ شخصي معلومات مه لیکئ)","نظر خوندي کړئ","نظر لرې کړئ","خوښو ته اضافه کړئ","له خوښو لرې کړئ","خوښ شوي","لا نمره نشته","تایید شوی پېرودونکی","یوازې د بشپړ فرمایش یا ریزرف پېرودونکی نظر ورکولی شي.","د پېرودونکي حساب","تازه کول","نور وګورئ","لا څه نشته","عملیات ناکام شول. بیا هڅه وکړئ.","نظر راپور کړئ","د راپور دلیل","راپور واستول شو","د ادارې لخوا پټ شوی","لرې شوی","خپور","د نظرونو اداره","نظر پټ کړئ","نظر بېرته راوړئ","دا عمل تایید کړئ؟","بېرته","بارېږي…","ستاسو نظر"]
} as const;
export function reputationCopy(locale:Locale){return Object.fromEntries(keys.map((k,i)=>[k,labels[locale][i]])) as Record<typeof keys[number],string>;}
