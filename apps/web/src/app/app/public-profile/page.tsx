"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {CUISINES,PROVINCES,LOCALES,emptyDirectoryProfile,directoryCopy,cuisineLabel,direction,type DirectoryProfile,type Cuisine} from "@dineflow/shared";
import {api,getContext} from "@/lib/context";
import {AuthLanguage,useAuthLocale} from "@/components/ui/auth-ui";
export default function PublicProfile(){
 const {locale,setLocale}=useAuthLocale(),c=directoryCopy(locale);
 const [profile,setProfile]=useState<DirectoryProfile>(emptyDirectoryProfile),[busy,setBusy]=useState(true),[allowed,setAllowed]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{let active=true;void getContext().then(async ctx=>{if(ctx.role!=="owner"||ctx.needsActivation)throw Error("DENIED");const response=await api("/api/tenant/public-profile");return response.json() as Promise<DirectoryProfile>;}).then(data=>{if(active){setProfile(data);setAllowed(true);}}).catch(()=>{if(active)setMessage(c.error);}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[]);
 const update=<K extends keyof DirectoryProfile>(key:K,value:DirectoryProfile[K])=>setProfile(p=>({...p,[key]:value}));
 async function save(){setBusy(true);setMessage("");try{const response=await api("/api/tenant/public-profile",{method:"PUT",body:JSON.stringify(profile)});setProfile(await response.json());setMessage(c.saved);}catch{setMessage(c.error);}finally{setBusy(false);}}
 return <main dir={direction(locale)} style={{maxWidth:850,margin:"auto",padding:24}}><div style={{display:"flex",justifyContent:"space-between"}}><Link href="/app/overview">{c.back}</Link><AuthLanguage locale={locale} onChange={setLocale}/></div><h1>{c.settings}</h1>{message&&<p role="status">{message}</p>}{!allowed?<p>{busy?c.loading:c.error}</p>:<form onSubmit={e=>{e.preventDefault();void save();}} style={{display:"grid",gap:14}}>
 <label className="field">{c.province}<select value={profile.province} onChange={e=>update("province",e.target.value)}><option value="">{c.all}</option>{PROVINCES.map(p=><option key={p}>{p}</option>)}</select></label>
 <label className="field">{c.city}<input maxLength={80} value={profile.city} onChange={e=>update("city",e.target.value)}/></label><label className="field">{c.address}<input maxLength={250} value={profile.address} onChange={e=>update("address",e.target.value)}/></label>
 <label className="field">{c.cuisine}<select value={profile.cuisine} onChange={e=>update("cuisine",e.target.value as Cuisine)}>{CUISINES.map(x=><option key={x} value={x}>{cuisineLabel(locale,x)}</option>)}</select></label>
 {LOCALES.map(l=><label className="field" key={l}>{c.description} — {l==="en"?"English":l==="fa-AF"?"دری":"پښتو"}<textarea rows={3} maxLength={1000} dir={direction(l)} value={profile.description[l]??""} onChange={e=>update("description",{...profile.description,[l]:e.target.value})}/></label>)}
 <label className="field">{c.cover}<input type="url" dir="ltr" value={profile.coverUrl??""} onChange={e=>update("coverUrl",e.target.value||null)}/></label><label className="field">{c.logo}<input type="url" dir="ltr" value={profile.logoUrl??""} onChange={e=>update("logoUrl",e.target.value||null)}/></label>
 <h2>{c.hours}</h2>{profile.hours.map((h,i)=><div key={i} style={{display:"flex",gap:8,flexWrap:"wrap"}}><select aria-label={c.hours} value={h.day} onChange={e=>update("hours",profile.hours.map((x,j)=>j===i?{...x,day:Number(e.target.value)}:x))}>{c.days.split(",").map((d,n)=><option value={n} key={d} disabled={profile.hours.some((x,j)=>j!==i&&x.day===n)}>{d}</option>)}</select><input aria-label={c.open} type="time" required value={h.open} onChange={e=>update("hours",profile.hours.map((x,j)=>j===i?{...x,open:e.target.value}:x))}/><input aria-label={c.closed} type="time" required value={h.close} onChange={e=>update("hours",profile.hours.map((x,j)=>j===i?{...x,close:e.target.value}:x))}/><button type="button" onClick={()=>update("hours",profile.hours.filter((_,j)=>j!==i))}>{c.remove}</button></div>)}
 <button type="button" disabled={profile.hours.length>=7} onClick={()=>update("hours",[...profile.hours,{day:[0,1,2,3,4,5,6].find(d=>!profile.hours.some(h=>h.day===d))??0,open:"09:00",close:"21:00"}])}>{c.addHours}</button>
 <label><input type="checkbox" checked={profile.published} onChange={e=>update("published",e.target.checked)}/> {c.publish}</label><button className="button button-primary" disabled={busy}>{busy?c.loading:c.save}</button><Link href="/restaurants">{c.title}</Link>
 </form>}</main>;
}
