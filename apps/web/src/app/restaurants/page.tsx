"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {CUISINES,PROVINCES,directoryCopy,cuisineLabel,restaurantDescription,direction,type Cuisine,type DirectoryRestaurant,type DirectoryResult} from "@dineflow/shared";
import {AuthLanguage,useAuthLocale} from "@/components/ui/auth-ui";
import {api} from "@/lib/context";
import {ratingText,reputationCopy} from "@dineflow/shared";
import "./directory.css";
export default function Directory(){
 const router=useRouter();
 const {locale,setLocale}=useAuthLocale(),c=directoryCopy(locale);
 const [q,setQ]=useState(""),[province,setProvince]=useState(""),[city,setCity]=useState(""),[cuisine,setCuisine]=useState(""),[sort,setSort]=useState("recommended"),[open,setOpen]=useState(false);
 const [rows,setRows]=useState<DirectoryRestaurant[]>([]),[next,setNext]=useState<number|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const [detail,setDetail]=useState<DirectoryRestaurant|null>(null),[offset,setOffset]=useState(0);
 const params=new URLSearchParams({q,province,city,cuisine,sort,open:String(open),offset:String(offset)});
 const key=params.toString();
 useEffect(()=>{let current=true;const controller=new AbortController();setBusy(true);setError(false);
 const timer=setTimeout(()=>{void api("/api/public/restaurants?"+key,{signal:controller.signal}).then(r=>r.json() as Promise<DirectoryResult>).then(r=>{if(current){setRows(old=>offset===0?r.restaurants:[...old,...r.restaurants.filter(x=>!old.some(y=>y.slug===x.slug))]);setNext(r.nextOffset);}}).catch(()=>{if(current)setError(true);}).finally(()=>{if(current)setBusy(false);});},250);
 return()=>{current=false;clearTimeout(timer);controller.abort();};},[key,offset,retry]);
 const change=(fn:()=>void)=>{setOffset(0);setRows([]);setNext(null);setDetail(null);fn();};
 function show(slug:string){router.push("/restaurants/"+encodeURIComponent(slug));}
 const image=(url:string|null,cls:string)=><>{url&&<img className={cls} src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display="none";}}/>}</>;
 const state=(r:DirectoryRestaurant)=>r.openNow===null?c.unknown:r.openNow?c.open:c.closed;
 return <main className="directory" dir={direction(locale)}>
 <header className="directory-header"><strong>DineFlow</strong><nav><Link href="/customer">{c.account}</Link><Link href="/customer/favorites">{reputationCopy(locale).favorites}</Link><Link href="/login">{c.staff}</Link><AuthLanguage locale={locale} onChange={setLocale}/></nav></header>
 <h1>{c.title}</h1>
 <section className="directory-filters" aria-label={c.search}>
 <label>{c.search}<input value={q} maxLength={100} onChange={e=>change(()=>setQ(e.target.value))}/></label>
 <label>{c.province}<select value={province} onChange={e=>change(()=>setProvince(e.target.value))}><option value="">{c.all}</option>{PROVINCES.map(p=><option key={p}>{p}</option>)}</select></label>
 <label>{c.city}<input value={city} maxLength={80} onChange={e=>change(()=>setCity(e.target.value))}/></label>
 <label>{c.cuisine}<select value={cuisine} onChange={e=>change(()=>setCuisine(e.target.value))}><option value="">{c.all}</option>{CUISINES.map(x=><option key={x} value={x}>{cuisineLabel(locale,x)}</option>)}</select></label>
 <label>{c.sort}<select value={sort} onChange={e=>change(()=>setSort(e.target.value))}><option value="recommended">{c.recommended}</option><option value="name">{c.alphabetical}</option></select></label>
 <label className="directory-check"><input type="checkbox" checked={open} onChange={e=>change(()=>setOpen(e.target.checked))}/>{c.openOnly}</label>
 </section>
 {error&&<div role="alert">{c.error} <button onClick={()=>setRetry(v=>v+1)}>{c.retry}</button></div>}
 {detail?<section className="directory-detail"><button onClick={()=>setDetail(null)}>{c.back}</button>{image(detail.coverUrl,"directory-cover")}{image(detail.logoUrl,"directory-logo")}<h2>{detail.name}</h2><p>{state(detail)} · {cuisineLabel(locale,detail.cuisine)}</p><p>{detail.province}, {detail.city} — {detail.address}</p><p>{restaurantDescription(detail,locale)}</p><h3>{c.hours}</h3>{detail.hours.length?detail.hours.slice().sort((a,b)=>a.day-b.day).map(h=><p key={h.day}>{c.days.split(",")[h.day]} <bdi>{h.open} – {h.close}</bdi></p>):<p>{c.unknown}</p>}</section>:<>
 <section className="directory-grid">{rows.map(r=><article className="directory-card" key={r.slug}><div className="directory-banner">{image(r.coverUrl,"directory-cover")}{image(r.logoUrl,"directory-logo")}</div><div className="directory-body"><p className="directory-meta">{r.featured?c.featured+" · ":""}{state(r)}</p><h2>{r.name}</h2><p>{ratingText(r.ratingAverage,r.ratingCount,locale)}</p><p>{r.province} · {r.city} · {cuisineLabel(locale,r.cuisine as Cuisine)}</p><p className="directory-description">{restaurantDescription(r,locale)}</p><button onClick={()=>void show(r.slug)}>{c.details}</button></div></article>)}</section>
 {!busy&&!error&&!rows.length&&<p>{c.empty}</p>}{busy&&<p role="status">{c.loading}</p>}{next!==null&&!busy&&<button onClick={()=>setOffset(next)}>{c.loadMore}</button>}</>}
 </main>;
}
