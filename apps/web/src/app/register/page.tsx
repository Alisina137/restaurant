"use client";
import Link from "next/link";
import {ShieldCheck,LockKeyhole} from "lucide-react";
import {direction} from "@dineflow/shared";
import {useAuthLocale,AuthLanguage} from "@/components/ui/auth-ui";
export default function RegistrationClosed(){
 const {locale,setLocale}=useAuthLocale();
 const w=(en:string,fa:string,ps:string)=>locale==="en"?en:locale==="ps-AF"?ps:fa;
 return <main className="center-viewport" dir={direction(locale)}>
  <section className="notice-card" style={{maxWidth:540,width:"100%"}}>
   <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
    <ShieldCheck size={32}/><AuthLanguage locale={locale} onChange={setLocale}/>
   </div>
   <h1>{w("Account registration is invitation-only",
    "ثبت حساب فقط توسط مدیر امکان‌پذیر است",
    "د حساب ثبتول یوازې د مدیر له خوا کېږي")}</h1>
   <p className="muted">{w(
    "Only a platform administrator creates a restaurant and its initial owner. The restaurant owner creates employee accounts and provides one-time credentials privately. Public registration is disabled.",
    "فقط مدیر پلتفرم رستورانت و حساب مالک را می‌سازد. مالک حساب کارمندان را ایجاد می‌کند و مشخصات یک‌بارمصرف را به‌صورت خصوصی تحویل می‌دهد. ثبت‌نام عمومی بسته است.",
    "یوازې د پلاتفورم مدیر رستورانت او لومړنی مالک جوړوي. مالک د کارکوونکو حسابونه جوړوي او یو ځل معلومات په خصوصي ډول ورکوي. عامه ثبتول بند دي.")}</p>
   <Link className="button button-primary button-wide" href="/login">
    <LockKeyhole size={17}/>{w("Sign in to your restaurant","ورود به رستورانت","خپل رستورانت ته ننوځئ")}
   </Link>
  </section>
 </main>;
}
