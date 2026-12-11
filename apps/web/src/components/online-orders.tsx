"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {api,ApiError} from "@/lib/context";
import {AuthLanguage,useAuthLocale} from "@/components/ui/auth-ui";
import {onlineOrderCopy,menuName,menuPrice,direction,type OnlineOrderPage,type OnlineOrder} from "@dineflow/shared";
export function OnlineOrders({staff=false}:{staff?:boolean}){
 const {locale,setLocale}=useAuthLocale(),c=onlineOrderCopy(locale),base=staff?"/api/tenant/online-orders":"/api/customer/orders";
 const [orders,setOrders]=useState<OnlineOrder[]>([]),[next,setNext]=useState<number|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(false),[login,setLogin]=useState(false),[enabled,setEnabled]=useState(false),[configure,setConfigure]=useState(false);
 async function load(offset=0){setBusy(true);setError(false);try{const response=await api(base+"?offset="+offset);const result=await response.json() as OnlineOrderPage&{enabled?:boolean;canConfigure?:boolean};setOrders(old=>offset?[...old,...result.orders.filter(r=>!old.some(x=>x.id===r.id))]:result.orders);setNext(result.nextOffset);setEnabled(result.enabled??false);setConfigure(result.canConfigure??false);setLogin(false);}catch(e){setError(true);setLogin(e instanceof ApiError&&[401,403].includes(e.status));}finally{setBusy(false);}}
 useEffect(()=>{void load();},[base]);
 async function mutate(path:string,body:unknown,method="POST"){if(busy)return;setBusy(true);setError(false);try{await api(base+path,{method,body:JSON.stringify(body)});await load();}catch{setError(true);setBusy(false);}}
 return <main dir={direction(locale)} style={{maxWidth:1000,margin:"auto",padding:24,display:"grid",gap:14}}><header style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:12}}><Link href={staff?"/app/overview":"/customer"}>{c.done}</Link><AuthLanguage locale={locale} onChange={setLocale}/></header><h1>{staff?c.orders:c.mine}</h1><p>{c.pending}</p>
 {staff&&<div><p>{enabled?c.enabled:c.disabled}</p>{configure&&<button className="button button-primary" disabled={busy} onClick={()=>void mutate("/settings",{enabled:!enabled},"PUT")}>{enabled?c.disable:c.enable}</button>}</div>}
 <button className="button" disabled={busy} onClick={()=>void load()}>{c.refresh}</button>{error&&<p role="alert">{c.error} {!staff&&login&&<Link href="/customer">{c.done}</Link>}</p>}{!busy&&!error&&!orders.length&&<p>{c.empty}</p>}
 {orders.map(order=><article key={order.id} style={{border:"1px solid #cbd5d1",padding:16,borderRadius:12,display:"grid",gap:8}}><h2>{order.restaurantName}</h2><small><bdi>{order.id}</bdi> · {new Date(order.createdAt).toLocaleString()}</small><strong>{c[order.status]}</strong>{order.lines.map((line,i)=><div key={i}><p>{line.quantity} × {menuName({nameFa:line.itemNameFa,namePs:line.itemNamePs,nameEn:line.itemNameEn},locale)} — <bdi>{menuPrice(line.lineTotalMinor,locale)}</bdi></p>{line.modifierSnapshot.map(g=><small key={g.groupId}>{g.options.map(o=>menuName(o,locale)).join(", ")} </small>)}{line.note&&<p>{line.note}</p>}</div>)}<strong><bdi>{menuPrice(order.subtotalMinor,locale)}</bdi></strong>
 {order.status==="submitted"&&(staff?<div style={{display:"flex",gap:10}}><button className="button button-primary" disabled={busy} onClick={()=>void mutate("/"+order.id+"/decision",{version:order.version,status:"accepted"})}>{c.accept}</button><button className="button" disabled={busy} onClick={()=>void mutate("/"+order.id+"/decision",{version:order.version,status:"rejected"})}>{c.reject}</button></div>:<button className="button" disabled={busy} onClick={()=>void mutate("/"+order.id+"/cancel",{version:order.version})}>{c.cancel}</button>)}</article>)}
 {next!==null&&<button className="button" disabled={busy} onClick={()=>void load(next)}>{c.more}</button>}</main>;
}
