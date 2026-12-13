"use client";

import {type FormEvent,useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {ArrowLeft,ArrowRight,LockKeyhole,UtensilsCrossed,ShieldCheck} from "lucide-react";
import {direction,t,restaurantLoginUsername} from "@dineflow/shared";
import {authClient} from "@/lib/auth-client";
import {getContext,ApiError,api} from "@/lib/context";
import {au,validInviteRedirect} from "@/lib/auth-ux-copy";
import {AuthLanguage,PasswordField,useAuthLocale} from "@/components/ui/auth-ui";
import {InlineFeedback} from "@/components/ui/interaction-controls";

export default function LoginPage(){
 const router=useRouter(),{locale,setLocale}=useAuthLocale();
 const [email,setEmail]=useState(""),[password,setPassword]=useState("");
 const [restaurant,setRestaurant]=useState(""),[platformMode,setPlatformMode]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[needVerify,setNeedVerify]=useState(false);
 const [resending,setResending]=useState(false),[verificationNotice,setVerificationNotice]=useState("");
 const submitting=useRef(false);
 const [expired,setExpired]=useState(false);
 useEffect(()=>{setExpired(new URLSearchParams(window.location.search).get("expired")==="1");},[]);
 const inviteNext=typeof window!=="undefined"?
    validInviteRedirect(new URLSearchParams(window.location.search).get("next")):null;
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(submitting.current)return;
  submitting.current=true;setBusy(true);setError("");setNeedVerify(false);setVerificationNotice("");
  try{
   // Tenant code is a locator, never authorization. Bind the fresh session
   // server-side before any provisioned account may access restaurant APIs.
   const credential=email.trim().toLowerCase();
   const result=platformMode||credential.includes("@")?
     await authClient.signIn.email({email:credential,password}):
     await authClient.signIn.username({username:restaurantLoginUsername(restaurant,credential),password});
   if(result.error){
     if(result.error.code==="EMAIL_NOT_VERIFIED"){setNeedVerify(true);setError(au(locale,"emailVerified"));}
     else setError(t(locale,"invalidLogin"));
     return;
   }
   if(!platformMode&&!inviteNext){
     try{
       await api("/api/restaurant-access/bind",{method:"POST",
         body:JSON.stringify({restaurant:restaurant.trim().toLowerCase()})});
     }catch{
       await authClient.signOut();
       setError(locale==="en"?"Incorrect credentials or restaurant.":locale==="fa-AF"?
         "مشخصات ورود یا رستورانت نادرست است.":"د ننوتلو معلومات یا رستورانت ناسم دی.");
       return;
     }
   }
   if(inviteNext){router.replace(inviteNext);return;}
   try{
     const context=await getContext();
     if(context.role==="waiter"){await authClient.signOut();setError(t(locale,"mobileOnly"));return;}
     if(platformMode&&context.role!=="platform_admin"){
       await authClient.signOut();
       setError(locale==="en"?"Platform administrator account required.":locale==="fa-AF"?
         "حساب مدیر پلتفرم لازم است.":"د پلاتفورم مدیر حساب اړین دی.");
       return;
     }
     router.replace(context.defaultRoute);
   }catch(e){
     if(e instanceof ApiError&&e.status===403)setError(t(locale,"noMembership"));
     else if(e instanceof ApiError&&e.status===401){setError(au(locale,"expiredSession"));}
     else setError(t(locale,"offline"));
   }
  }catch{setError(t(locale,"offline"));}
  finally{submitting.current=false;setBusy(false);}
 }
 async function resendVerification(){
   if(resending||!email.trim())return;
   setResending(true);setVerificationNotice("");
   try{
    const next=inviteNext??"/onboarding/restaurant";
    const result=await authClient.sendVerificationEmail({
      email:email.trim().toLowerCase(),callbackURL:window.location.origin+next
    });
    if(result.error)throw new Error("VERIFY_FAILED");
    setVerificationNotice(au(locale,"resendSent"));
   }catch{setError(au(locale,"requestFailed"));}
   finally{setResending(false);}
 }
 const arrow=direction(locale)==="rtl"?<ArrowLeft size={18}/>:<ArrowRight size={18}/>;
 return <main className="auth-layout p18-auth-layout" dir={direction(locale)}>
   <section className="auth-intro">
     <div className="auth-brand"><span className="brand-mark"><img src="/dine-icon.png" alt="" width={44} height={44} style={{borderRadius:10}}/></span><span>Dine</span></div>
     <div className="auth-copy">
       <span className="eyebrow">RESTAURANT OPERATIONS</span>
       <h1>{t(locale,"welcome")}<span className="accent-dot">.</span></h1>
       <p>{t(locale,"signInHelp")}</p>
       <div className="auth-benefit"><ShieldCheck size={20}/><span>{t(locale,"secureBody")}</span></div>
     </div>
     <div className="auth-decoration" aria-hidden="true"><span className="orbit orbit-one"/><span className="orbit orbit-two"/><UtensilsCrossed size={72}/></div>
   </section>
   <section className="auth-form-panel">
     <div className="auth-form-top"><AuthLanguage locale={locale} onChange={setLocale} id="signin-language"/></div>
     <form onSubmit={submit} className="auth-card">
       <span className="auth-card-icon"><LockKeyhole size={22}/></span>
       <h2>{t(locale,"signIn")}</h2><p className="muted">{t(locale,"signInHelp")}</p>
       {expired&&<InlineFeedback tone="info" message={au(locale,"expiredSession")}/>}
       <label className="checkbox-line" style={{marginBottom:16}}>
         <input type="checkbox" checked={platformMode} onChange={e=>setPlatformMode(e.target.checked)}/>
         {locale==="en"?"Platform administrator sign-in":locale==="fa-AF"?
           "ورود مدیر پلتفرم":"د پلاتفورم مدیر ننوتل"}
       </label>
       {!platformMode&&<div className="field">
         <label htmlFor="signin-restaurant">{locale==="en"?"Restaurant code":locale==="fa-AF"?
           "کد رستورانت":"د رستورانت کوډ"}</label>
         <input id="signin-restaurant" dir="ltr" autoComplete="organization"
           value={restaurant} onChange={e=>setRestaurant(e.target.value.toLowerCase())}
           placeholder="restaurant-code" required maxLength={48}/>
       </div>}
       <div className="field"><label htmlFor="signin-email">
         {platformMode?t(locale,"email"):(locale==="en"?"Username or existing email":
          locale==="fa-AF"?"نام کاربری یا ایمیل قبلی":"کارن نوم یا پخوانی برېښنالیک")}</label>
         <input id="signin-email" name="email" type={platformMode?"email":"text"} autoComplete="username" value={email}
           onChange={e=>setEmail(e.target.value)} required maxLength={254}
           placeholder="staff@example.com" dir="ltr" autoFocus/>
       </div>
       <PasswordField id="signin-password" label={t(locale,"password")} value={password}
          onChange={setPassword} locale={locale} autoComplete="current-password" minLength={1}/>
       <div className="p18-auth-links"><Link className="text-link" href="/forgot-password">{au(locale,"forgotLink")}</Link></div>
       {error&&<InlineFeedback message={error}/>}
       {needVerify&&<button className="button" type="button" disabled={busy||resending}
         onClick={()=>void resendVerification()}>{resending?au(locale,"loading"):au(locale,"resend")}</button>}
       {verificationNotice&&<InlineFeedback tone="success" message={verificationNotice}/>}
       <button className="button button-primary button-wide" type="submit" disabled={busy}>
         <span>{busy?t(locale,"loading"):t(locale,"signIn")}</span>{busy?<span className="button-spinner"/>:arrow}
       </button>
       <p className="auth-note"><Link href="/restaurants">{locale==="en"?"Explore restaurants":locale==="fa-AF"?"رستورانت‌ها":"رستورانتونه وپلټئ"}</Link> · <Link href="/customer">{locale==="en"?"Customer account":locale==="fa-AF"?"حساب مشتری":"د پېرودونکي حساب"}</Link></p>
       <p className="auth-note">{t(locale,"support")}</p>
       <p className="auth-note">
         {locale==="en"?"Accounts are issued by your restaurant owner or the platform administrator.":
          locale==="fa-AF"?"حساب‌ها توسط مالک رستورانت یا مدیر پلتفرم ساخته می‌شوند.":
          "حسابونه د رستورانت د مالک یا د پلاتفورم د مدیر له خوا جوړېږي."}
       </p>
     </form>
   </section>
 </main>;
}
