"use client";
import {useEffect,useRef,useState} from "react";
import {useParams} from "next/navigation";
import Link from "next/link";
import {ReservationForm} from "@/components/reservations";
import {RestaurantReputation} from "@/components/reputation";
import {reputationCopy,ratingText,reservationCopy} from "@dineflow/shared";
import {directoryCopy,publicMenuCopy,cartCopy,onlineOrderCopy,menuName,menuPrice,restaurantDescription,cuisineLabel,direction,type DirectoryRestaurant,type PublicMenu,type PublicMenuItem} from "@dineflow/shared";
import {useAuthLocale} from "@/components/ui/auth-ui";
import {useCustomerCart,DishCartForm,CustomerCartPanel} from "@/components/customer-cart";
import {api,ApiError} from "@/lib/context";
import "../directory.css";
import "./menu.css";
export default function RestaurantMenu(){const {slug}=useParams<{slug:string}>();return <RestaurantMenuView key={slug} slug={slug}/>;}
function RestaurantMenuView({slug}:{slug:string}){
 const {locale}=useAuthLocale(),c=directoryCopy(locale),m=publicMenuCopy(locale);
 const cart=useCustomerCart(slug),cc=cartCopy(locale),[cartOpen,setCartOpen]=useState(false);
 useEffect(()=>{setCartOpen(new URLSearchParams(window.location.search).get("cart")==="1");},[slug]);
 const base="/api/public/restaurants/"+encodeURIComponent(slug);
 const [restaurant,setRestaurant]=useState<DirectoryRestaurant|null>(null),[profileError,setProfileError]=useState(false),[notFound,setNotFound]=useState(false),[revision,setRevision]=useState(0);
 const [tab,setTab]=useState<"menu"|"about"|"reviews"|"reservations">("menu"),[q,setQ]=useState(""),[category,setCategory]=useState(""),[available,setAvailable]=useState(false),[offset,setOffset]=useState(0);
 const [menu,setMenu]=useState<PublicMenu|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(false);
 const [item,setItem]=useState<PublicMenuItem|null>(null),[itemBusy,setItemBusy]=useState(false),[itemError,setItemError]=useState(false),[requestedItem,setRequestedItem]=useState("");
 const itemSequence=useRef(0);
 const query=new URLSearchParams({q,category,available:String(available),offset:String(offset)}).toString();
 useEffect(()=>{let active=true;const ac=new AbortController();setProfileError(false);setNotFound(false);
  void api(base,{signal:ac.signal}).then(r=>r.json() as Promise<DirectoryRestaurant>).then(r=>{if(active)setRestaurant(r);}).catch(e=>{if(active){setRestaurant(null);setProfileError(true);setNotFound(e instanceof ApiError&&e.status===404);}});
  return()=>{active=false;ac.abort();};
 },[base,revision]);
 useEffect(()=>{let active=true;const ac=new AbortController();setBusy(true);setError(false);
  const timer=setTimeout(()=>{void api(base+"/menu?"+query,{signal:ac.signal}).then(r=>r.json() as Promise<PublicMenu>).then(r=>{if(active)setMenu(old=>offset&&old?{...r,items:[...old.items,...r.items.filter(x=>!old.items.some(y=>x.id===y.id))]}:r);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setBusy(false);});},250);
  return()=>{active=false;clearTimeout(timer);ac.abort();};
 },[base,query,offset,revision]);
 useEffect(()=>()=>{itemSequence.current++;},[base]);
 function reset(fn:()=>void){itemSequence.current++;setItem(null);setRequestedItem("");setItemBusy(false);setItemError(false);setOffset(0);setMenu(old=>old?{...old,items:[],nextOffset:null}:null);fn();}
 async function show(id:string){const seq=++itemSequence.current;setRequestedItem(id);setItemBusy(true);setItemError(false);setItem(null);
  try{const response=await api(base+"/menu/items/"+encodeURIComponent(id));const data=await response.json() as PublicMenuItem;if(seq===itemSequence.current)setItem(data);}
  catch{if(seq===itemSequence.current)setItemError(true);}finally{if(seq===itemSequence.current)setItemBusy(false);}
 }
 const photo=(i:PublicMenuItem)=>i.imageId?<img className="public-menu-photo" src={base+"/menu/images/"+encodeURIComponent(i.imageId)} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display="none";}}/>:null;
 const refresh=()=>reset(()=>setRevision(v=>v+1));
 return <main className="directory public-menu" dir={direction(locale)}>
 <header className="directory-header"><Link href="/restaurants">{c.back} · {c.title}</Link><button disabled={!cart.ready} onClick={()=>setCartOpen(v=>!v)}>{cc.cart} ({cart.entries.reduce((n,e)=>n+e.line.quantity,0)})</button></header>
 {cartOpen&&cart.ready?<CustomerCartPanel slug={slug} locale={locale} entries={cart.entries} onChange={cart.change} storageError={cart.storageError} onBack={()=>setCartOpen(false)}/>:profileError?<section role="alert"><h1>{notFound?m.notFound:m.error}</h1><button onClick={refresh}>{m.retry}</button></section>:!restaurant?<p role="status">{c.loading}</p>:<>
 <section className="public-menu-hero">{restaurant.coverUrl&&<img className="public-menu-cover" src={restaurant.coverUrl} alt="" referrerPolicy="no-referrer"/>}<div className="public-menu-identity">{restaurant.logoUrl&&<img className="directory-logo" src={restaurant.logoUrl} alt="" referrerPolicy="no-referrer"/>}<div><h1>{restaurant.name}</h1><p>{ratingText(restaurant.ratingAverage,restaurant.ratingCount,locale)}</p><p>{restaurant.province} · {restaurant.city} · {cuisineLabel(locale,restaurant.cuisine)}</p><p className="directory-meta">{restaurant.openNow===null?c.unknown:restaurant.openNow?c.open:c.closed}</p></div></div></section>
 <nav className="public-menu-tabs" aria-label={m.menu}><button aria-pressed={tab==="menu"} onClick={()=>setTab("menu")}>{m.menu}</button><button aria-pressed={tab==="about"} onClick={()=>setTab("about")}>{m.about}</button><button aria-pressed={tab==="reviews"} onClick={()=>setTab("reviews")}>{reputationCopy(locale).reviews}</button><button aria-pressed={tab==="reservations"} onClick={()=>setTab("reservations")}>{reservationCopy(locale).book}</button></nav>
 {tab==="reservations"?<ReservationForm slug={slug} locale={locale}/>:tab==="reviews"?<RestaurantReputation slug={slug} locale={locale}/>:tab==="about"?<section className="directory-detail"><p>{restaurantDescription(restaurant,locale)}</p><h2>{c.address}</h2><p>{restaurant.address}</p><h2>{c.hours}</h2>{restaurant.hours.length?restaurant.hours.slice().sort((a,b)=>a.day-b.day).map(h=><p key={h.day}>{c.days.split(",")[h.day]} <bdi>{h.open} – {h.close}</bdi></p>):<p>{c.unknown}</p>}</section>:<>
 <p className="public-menu-note">{onlineOrderCopy(locale).pending}</p>
 <section className="directory-filters"><label>{m.search}<input value={q} maxLength={100} onChange={e=>reset(()=>setQ(e.target.value))}/></label><label>{m.all}<select value={category} onChange={e=>reset(()=>setCategory(e.target.value))}><option value="">{m.all}</option>{menu?.categories.map(x=><option key={x.id} value={x.id}>{menuName(x,locale)}</option>)}</select></label><label className="directory-check"><input type="checkbox" checked={available} onChange={e=>reset(()=>setAvailable(e.target.checked))}/>{m.availableOnly}</label><button onClick={refresh}>{m.refresh}</button></section>
 {error&&<p role="alert">{m.error} <button onClick={()=>setRevision(v=>v+1)}>{m.retry}</button></p>}
 {requestedItem?<section className="directory-detail" aria-busy={itemBusy}><button onClick={()=>{itemSequence.current++;setRequestedItem("");setItem(null);setItemBusy(false);}}>{m.back}</button>{itemBusy?<p role="status">{m.loading}</p>:itemError?<p role="alert">{m.error} <button onClick={()=>void show(requestedItem)}>{m.retry}</button></p>:item&&<>{photo(item)}<h2>{menuName(item,locale)}</h2><p><bdi>{menuPrice(item.priceMinor,locale)}</bdi> · {item.soldOut?m.soldOut:m.available}</p><p>{item.description}</p><p>{m.allergens}: {item.allergens.length?item.allergens.join(", "):m.noneListed}</p>{item.preparationMinutes!==null&&<p>{m.prep}: {item.preparationMinutes}</p>}{cart.ready&&<DishCartForm slug={slug} key={item.id+":"+item.version} item={item} locale={locale} entries={cart.entries} onChange={cart.change} onCart={()=>{setRequestedItem("");setItem(null);setCartOpen(true);}}/>}</>}</section>:<>
 <section className="directory-grid">{menu?.items.map(i=><article className="directory-card" key={i.id}>{photo(i)}<div className="directory-body"><p className="directory-meta">{i.soldOut?m.soldOut:m.available}</p><h2>{menuName(i,locale)}</h2><p className="directory-description">{i.description}</p><p><strong><bdi>{menuPrice(i.priceMinor,locale)}</bdi></strong></p><button onClick={()=>void show(i.id)}>{m.details}</button></div></article>)}</section>
 {busy?<p role="status">{m.loading}</p>:!error&&!menu?.items.length?<p>{m.empty}</p>:null}{menu?.nextOffset!=null&&!busy&&<button onClick={()=>setOffset(menu.nextOffset!)}>{m.more}</button>}</>}
 </>}
 </>}</main>;
}
