"use client";
import Link from "next/link";
import {useRef,useState} from "react";
import {Smartphone,LogOut} from "lucide-react";
import {useRouter} from "next/navigation";
import {direction,experienceCopy,t} from "@dineflow/shared";
import {AuthLanguage,useAuthLocale} from "@/components/ui/auth-ui";
import {authClient} from "@/lib/auth-client";
export default function MobileAccessPage(){
 const router=useRouter(),{locale,setLocale}=useAuthLocale(),copy=experienceCopy(locale);
 const [busy,setBusy]=useState(false),[error,setError]=useState(false),lock=useRef(false);
 async function leave(){if(lock.current)return;lock.current=true;setBusy(true);setError(false);
  try{const result=await authClient.signOut();if(result.error)throw Error("SIGNOUT_FAILED");router.replace("/login");}
  catch{setError(true);}finally{lock.current=false;setBusy(false);}
 }
 return <main className="center-viewport" dir={direction(locale)}><section className="notice-card p59-mobile-access">
  <div className="p59-notice-heading"><Smartphone size={32} aria-hidden="true"/><AuthLanguage locale={locale} onChange={setLocale}/></div>
  <h1>{copy.mobileTitle}</h1><p>{copy.mobileBody}</p>
  {error&&<p role="alert" className="form-error">{t(locale,"offline")}</p>}
  <button className="button button-primary" disabled={busy} onClick={()=>void leave()}><LogOut size={18} aria-hidden="true"/>{t(locale,busy?"loading":"signOut")}</button>
  <Link className="text-link" href="/login">{copy.returnLogin}</Link>
 </section></main>;
}
