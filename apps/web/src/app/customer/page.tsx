"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import Link from "next/link";
import {customerCopy,directoryCopy,onlineOrderCopy,reservationCopy,reputationCopy,direction} from "@dineflow/shared";
import {authClient} from "@/lib/auth-client";
import {api} from "@/lib/context";
import {AuthLanguage,PasswordField,useAuthLocale} from "@/components/ui/auth-ui";
type Customer={role:"customer";user:{id:string;name:string;email:string}};
export default function CustomerPage(){
 const {locale,setLocale}=useAuthLocale(),c=customerCopy(locale);
 const [returnRestaurant,setReturnRestaurant]=useState("");
 useEffect(()=>{const slug=new URLSearchParams(window.location.search).get("restaurant")??"";if(/^[a-z0-9-]{3,48}$/.test(slug))setReturnRestaurant(slug);},[]);
 const [mode,setMode]=useState<"login"|"register">("login");
 const [name,setName]=useState(""),[username,setUsername]=useState(""),[email,setEmail]=useState("");
 const [password,setPassword]=useState(""),[repeat,setRepeat]=useState("");
 const [person,setPerson]=useState<Customer|null>(null),[checking,setChecking]=useState(true);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const lock=useRef(false);
 async function load(){const r=await api("/api/customer/me");return await r.json() as Customer;}
 useEffect(()=>{let active=true;void load().then(p=>{if(active)setPerson(p);}).catch(()=>{}).finally(()=>{if(active)setChecking(false);});return()=>{active=false;};},[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current)return;setError("");setNotice("");
  if(mode==="register"&&(password.length<12||password.length>128||password!==repeat)){setError(c.passwordRule);return;}
  lock.current=true;setBusy(true);
  try{
   if(mode==="register"){
    await api("/api/customer/register",{method:"POST",body:JSON.stringify({name,email,username,password})});
    setMode("login");setNotice(c.verify);setPassword("");setRepeat("");return;
   }
   const result=await authClient.signIn.email({email:email.trim().toLowerCase(),password});
   if(result.error){setError(result.error.code==="EMAIL_NOT_VERIFIED"?c.verify:c.error);return;}
   try{setPerson(await load());setPassword("");}
   catch{await authClient.signOut();setError(c.denied);}
  }catch{setError(c.error);}finally{lock.current=false;setBusy(false);}
 }
 async function resend(){
  if(lock.current||!email.includes("@"))return;
  lock.current=true;setBusy(true);setError("");
  try{const result=await authClient.sendVerificationEmail({email:email.trim().toLowerCase(),callbackURL:window.location.origin+"/customer"});
   if(result.error)throw new Error("VERIFY_FAILED");setNotice(c.verify);
  }catch{setError(c.error);}finally{lock.current=false;setBusy(false);}
 }
 async function logout(){if(lock.current)return;lock.current=true;setBusy(true);try{const result=await authClient.signOut();if(result.error)throw new Error("SIGN_OUT_FAILED");setPerson(null);}catch{setError(c.error);}finally{lock.current=false;setBusy(false);}}
 return <main className="auth-layout p18-auth-layout" dir={direction(locale)}>
  <section className="auth-intro"><div className="auth-brand">DineFlow</div><div className="auth-copy"><h1>{c.title}</h1></div></section>
  <section className="auth-form-panel"><div className="auth-form-top"><AuthLanguage locale={locale} onChange={setLocale}/></div>
   <div className="auth-card"><h2>{person?c.welcome:mode==="register"?c.register:c.login}</h2><p><Link href={returnRestaurant?"/restaurants/"+returnRestaurant+"?cart=1":"/restaurants"}>{returnRestaurant?directoryCopy(locale).back:directoryCopy(locale).title}</Link></p>
   {checking?<p role="status">{c.busy}</p>:person?<><p>{person.user.name}</p><Link href="/customer/reservations">{reservationCopy(locale).mine}</Link><p><Link href="/customer/favorites">{reputationCopy(locale).favorites}</Link></p><p><bdi>{person.user.email}</bdi></p><button className="button button-primary button-wide" disabled={busy} onClick={()=>void logout()}>{c.logout}</button></>:<>
   <form onSubmit={submit}>
    {mode==="register"&&<><div className="field"><label htmlFor="customer-name">{c.name}</label><input id="customer-name" autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></div><div className="field"><label htmlFor="customer-username">{c.username}</label><input id="customer-username" dir="ltr" autoComplete="username" required pattern="[a-z][a-z0-9_]{2,29}" maxLength={30} value={username} onChange={e=>setUsername(e.target.value.toLowerCase())}/></div></>}
    <div className="field"><label htmlFor="customer-email">{c.email}</label><input id="customer-email" type="email" dir="ltr" required autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></div>
    <PasswordField id="customer-password" label={c.password} locale={locale} value={password} onChange={setPassword} minLength={mode==="register"?12:1} autoComplete={mode==="register"?"new-password":"current-password"}/>
    {mode==="register"&&<PasswordField id="customer-repeat" label={c.confirm} locale={locale} value={repeat} onChange={setRepeat}/>}
    <button className="button button-primary button-wide" disabled={busy} type="submit">{busy?c.busy:mode==="register"?c.register:c.login}</button>
   </form>
   <button className="button button-wide" disabled={busy} onClick={()=>{setMode(mode==="login"?"register":"login");setPassword("");setRepeat("");setError("");setNotice("");}}>{mode==="login"?c.register:c.login}</button>
   {mode==="login"&&<><button className="button button-wide" disabled={busy||!email.includes("@")} onClick={()=>void resend()}>{c.resend}</button><Link className="text-link" href="/forgot-password">{c.forgot}</Link></>}
   <p><Link className="text-link" href="/login">{c.staff}</Link></p>
   </>}
   {notice&&<p role="status">{notice}</p>}{error&&<p role="alert" className="ds-field-error">{error}</p>}
   </div>
  </section>
 </main>;
}
