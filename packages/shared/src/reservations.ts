import type {Locale} from "./index";
export type ReservationStatus="requested"|"confirmed"|"declined"|"cancelled"|"completed"|"no_show";
export type ReservationInput={date:string;time:string;partySize:number;phone:string;note:string};
export type Reservation={id:string;restaurantName:string;startsAt:string;endsAt:string;partySize:number;phone:string;note:string;status:ReservationStatus;version:number;tableLabel:string|null};
export type ReservationPage={reservations:Reservation[];nextOffset:number|null;enabled?:boolean;canConfigure?:boolean};
export const reservationDuration=90*60*1000;
export function reservationStart(date:string,time:string):Date|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):(00|30)$/.test(time))return null;
 const d=new Date(date+"T"+time+":00+04:30");
 if(!Number.isFinite(d.getTime())||new Date(d.getTime()+270*60000).toISOString().slice(0,16)!==date+"T"+time)return null;
 return d;
}
export function validReservation(input:ReservationInput,now=Date.now()){
 const start=reservationStart(input.date,input.time);
 return !!start&&start.getTime()>=now+30*60000&&start.getTime()<=now+30*86400000&&Number.isInteger(input.partySize)&&input.partySize>=1&&input.partySize<=20&&/^\+?[0-9]{7,15}$/.test(input.phone.trim())&&input.note.length<=400;
}
export function reservationActions(status:ReservationStatus,staff:boolean,start:string,now=Date.now()):ReservationStatus[]{
 const future=new Date(start).getTime()>now;
 if(status==="requested")return staff?(future?["confirmed","declined"]:["declined"]):(future?["cancelled"]:[]);
 if(status==="confirmed")return staff?(future?["cancelled"]:["completed","no_show","cancelled"]):(future?["cancelled"]:[]);
 return [];
}
export function reservationTime(value:string,locale:Locale){return new Date(value).toLocaleString(locale,{timeZone:"Asia/Kabul",dateStyle:"medium",timeStyle:"short"});}
const labels={
 en:["Table reservations","My reservations","Request a table","Date (YYYY-MM-DD)","Time (HH:MM, Kabul)","Guests","Contact phone","Optional note","Send request","Pending confirmation","Confirmed","Declined","Cancelled","Completed","No-show","Enable reservations","Disable new requests","Reservations enabled","Reservations unavailable","Refresh","Load more","No reservations","Action failed. Refresh before retrying.","90-minute request, 30 minutes to 30 days ahead, Kabul time. Restaurant confirmation required. No live availability or payment promised.","Check date, half-hour time, guests and phone.","Assigned table","Back","Customer account","Confirm this action?"],
 "fa-AF":["رزرو میز","رزروهای من","درخواست رزرو میز","تاریخ میلادی (YYYY-MM-DD)","زمان کابل (HH:MM)","تعداد مهمان","شماره تماس","یادداشت اختیاری","ارسال درخواست","در انتظار تأیید","تأیید شد","رد شد","لغو شد","تکمیل شد","عدم حضور","فعال‌سازی رزرو","توقف درخواست‌های جدید","رزرو فعال است","رزرو در دسترس نیست","تازه‌سازی","نمایش بیشتر","رزروی نیست","عملیات ناکام شد. تازه‌سازی کنید.","درخواست ۹۰ دقیقه‌ای، ۳۰ دقیقه تا ۳۰ روز آینده به وقت کابل. تأیید رستورانت لازم است؛ موجودی زنده یا پرداخت تضمین نمی‌شود.","تاریخ، زمان نیم‌ساعته، تعداد و شماره تماس را بررسی کنید.","میز تعیین شده","بازگشت","حساب مشتری","این عملیات تأیید شود؟"],
 "ps-AF":["د مېز ریزرف","زما ریزرفونه","د مېز غوښتنه","میلادي نېټه (YYYY-MM-DD)","د کابل وخت (HH:MM)","مېلمانه","د اړیکې شمېره","اختیاري یادښت","غوښتنه واستوئ","تایید ته انتظار","تایید شوی","رد شوی","لغوه شوی","بشپړ","نه حاضرېدل","ریزرف فعالول","نوې غوښتنې بندول","ریزرف فعال دی","ریزرف نشته","تازه کول","نور وګورئ","ریزرف نشته","عملیات ناکام شول. تازه کړئ.","۹۰ دقیقې، ۳۰ دقیقې تر ۳۰ ورځو مخکې، د کابل وخت. د رستورانت تایید اړین دی؛ ژوندی موجودیت او تادیه نه تضمینېږي.","نېټه، نیم ساعته وخت، شمېر او شمېره وګورئ.","ټاکل شوی مېز","بېرته","د پېرودونکي حساب","دا عمل تایید کړئ؟"]
} as const;
const keys=["title","mine","book","date","time","party","phone","note","request","requested","confirmed","declined","cancelled","completed","no_show","enable","disable","enabled","disabled","refresh","more","empty","error","notice","invalid","table","back","login","confirm"] as const;
export function reservationCopy(locale:Locale){return Object.fromEntries(keys.map((key,i)=>[key,labels[locale][i]])) as Record<typeof keys[number],string>;}
