"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {directoryCopy,direction} from "@dineflow/shared";
import {api,getContext} from "@/lib/context";
import {AuthLanguage,useAuthLocale} from "@/components/ui/auth-ui";
export default function Featured(){
 const {locale,setLocale}=useAuthLocale(),c=directoryCopy(locale);
 const [slug,setSlug]=useState(""),[allowed,setAllowed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{let active=true;void getContext().then(ctx=>{if(active)setAllowed(ctx.role==="platform_admin");}).catch(()=>{});return()=>{active=false;};},[]);
 async function update(featured:boolean){if(!slug.trim()||busy)return;setBusy(true);setMessage("");try{await api("/api/platform/directory-featured/"+encodeURIComponent(slug.trim()),{method:"PUT",body:JSON.stringify({featured})});setMessage(c.saved);}catch{setMessage(c.error);}finally{setBusy(false);}}
 return <main dir={direction(locale)} style={{maxWidth:640,margin:"auto",padding:24}}><Link href="/platform/overview">{c.back}</Link><AuthLanguage locale={locale} onChange={setLocale}/><h1>{c.featured}</h1>{allowed?<><label className="field">{c.slug}<input value={slug} maxLength={48} dir="ltr" onChange={e=>setSlug(e.target.value)}/></label><div style={{display:"flex",gap:10,flexWrap:"wrap"}}><button className="button button-primary" disabled={busy||!slug.trim()} onClick={()=>void update(true)}>{c.feature}</button><button className="button" disabled={busy||!slug.trim()} onClick={()=>void update(false)}>{c.unfeature}</button></div></>:<p>{c.loading}</p>}{message&&<p role="status">{message}</p>}<p><Link href="/restaurants">{c.title}</Link></p></main>;
}
