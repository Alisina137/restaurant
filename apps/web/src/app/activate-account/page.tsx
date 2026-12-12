"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {ShieldCheck,KeyRound,UserRoundCheck} from "lucide-react";
import {direction} from "@dineflow/shared";
import {PasswordField,useAuthLocale,AuthLanguage} from "@/components/ui/auth-ui";
import {api,type WorkspaceContext} from "@/lib/context";
import {authClient} from "@/lib/auth-client";

export default function ActivateAccount(){
 const router=useRouter(),{locale,setLocale}=useAuthLocale();
 const [username,setUsername]=useState(""),[current,setCurrent]=useState(""),
  [next,setNext]=useState(""),[repeat,setRepeat]=useState(""),
  [error,setError]=useState(""),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
 const pending=useRef(false);
 useEffect(()=>{
  let active=true;
  setReady(false);
  void api("/api/restaurant-access/activation-context?surface=web").then(r=>r.json() as Promise<WorkspaceContext>).then(ctx=>{
   if(!active)return;
   if(!ctx.needsActivation)router.replace(ctx.defaultRoute);
   else setReady(true);
  }).catch(()=>{if(active)router.replace("/login");});
  return()=>{active=false;};
 },[router]);
 const label=(en:string,fa:string,ps:string)=>locale==="en"?en:locale==="ps-AF"?ps:fa;
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(pending.current)return;
  setError("");
  if(!/^[a-z][a-z0-9_]{2,29}$/.test(username.trim().toLowerCase())||
   next.length<12||next.length>128||next!==repeat||current===next){
   setError(label("Choose a new username and a strong different password.",
     "نام کاربری جدید و رمز قوی متفاوت انتخاب کنید.",
     "نوی کارن نوم او یو قوي بېل پټنوم غوره کړئ."));return;
  }
  pending.current=true;setBusy(true);
  try{
   await api("/api/restaurant-access/activate",{method:"POST",body:JSON.stringify({
    username:username.trim().toLowerCase(),currentPassword:current,newPassword:next})});
   setCurrent("");setNext("");setRepeat("");
   await authClient.signOut().catch(()=>{});
   router.replace("/login?activated=1");
  }catch{
   setError(label("Could not activate. Check your temporary password or select another username.",
     "فعال‌سازی ممکن نشد. رمز موقت یا نام کاربری جدید را بررسی کنید.",
     "فعالول بریالي نه شول. لنډمهاله پټنوم یا نوی نوم وګورئ."));
  }finally{pending.current=false;setBusy(false);}
 }
 return <main className="center-viewport p18-auth-layout" dir={direction(locale)}>
  <section className="notice-card" style={{maxWidth:520,width:"100%"}}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}>
    <UserRoundCheck size={32}/><AuthLanguage locale={locale} onChange={setLocale}/>
   </div>
   <h1>{label("Secure your new restaurant account",
    "حساب جدید رستورانت خود را امن سازید",
    "د خپل رستورانت نوی حساب خوندي کړئ")}</h1>
   <p className="muted">{label(
    "Your temporary login can be used only to activate this account. Set BOTH a new username and a new password before working.",
    "ورود موقت تنها برای فعال‌سازی است. پیش از شروع کار هم نام کاربری و هم رمز عبور را تغییر دهید.",
    "لنډمهالی ننوتل یوازې د فعالولو لپاره دي. د کار نه مخکې کارن نوم او پټنوم دواړه بدل کړئ.")}</p>
   {!ready?<p role="status">{label("Checking account…","بررسی حساب…","حساب کتل کېږي…")}</p>:
    <form onSubmit={e=>void submit(e)} className="content-stack">
     <div className="field"><label htmlFor="activate-name">{label("New username","نام کاربری جدید","نوی کارن نوم")}</label>
      <input id="activate-name" required minLength={3} maxLength={30} dir="ltr"
       autoComplete="off" pattern="[a-z][a-z0-9_]{2,29}" value={username}
       onChange={e=>setUsername(e.target.value.toLowerCase())}/>
     </div>
     <PasswordField id="activate-current" label={label("Temporary password","رمز موقت","لنډمهالی پټنوم")}
      value={current} onChange={setCurrent} locale={locale} autoComplete="current-password" minLength={1}/>
     <PasswordField id="activate-new" label={label("New password","رمز جدید","نوی پټنوم")}
      value={next} onChange={setNext} locale={locale} autoComplete="new-password"/>
     <PasswordField id="activate-confirm" label={label("Confirm new password","تأیید رمز جدید","نوی پټنوم تایید")}
      value={repeat} onChange={setRepeat} locale={locale} autoComplete="new-password"/>
     {error&&<p role="alert" className="form-error">{error}</p>}
     <button className="button button-primary button-wide" disabled={busy} type="submit">
      <KeyRound size={18}/>{busy?label("Activating…","در حال فعال‌سازی…","فعالېږي…"):
       label("Activate secure account","فعال‌سازی حساب امن","خوندي حساب فعال کړئ")}</button>
    </form>}
   <p className="muted" style={{display:"flex",alignItems:"center",gap:8}}>
    <ShieldCheck size={17}/>{label("Credentials must not be shared or stored in staff messages.",
      "مشخصات ورود را با دیگران شریک نکنید.","د ننوتلو معلومات مه شریکوئ.")}</p>
   <button type="button" className="button" onClick={()=>void authClient.signOut().finally(()=>router.replace("/login"))}>
    {label("Use another account","حساب دیگر","بل حساب")}</button>
  </section>
 </main>;
}
