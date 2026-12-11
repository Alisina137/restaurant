"use client";
import {useEffect,useState} from "react";
import {api,ApiError} from "@/lib/context";
import {orderTimeline,orderUpdateLabel,trackingCopy,type Locale,type OrderUpdate,type OrderUpdates} from "@dineflow/shared";
export function OrderTracking({base,locale,selected,onSelect}:{base:string;locale:Locale;selected:string|null;onSelect:(id:string|null)=>void}){
 const c=trackingCopy(locale),[feed,setFeed]=useState<OrderUpdate[]>([]),[history,setHistory]=useState<OrderUpdate[]>([]),[failed,setFailed]=useState(false),[last,setLast]=useState<string|null>(null),[revision,setRevision]=useState(0);
 useEffect(()=>{
  let live=true,running=false;
  setFeed([]);setHistory([]);setLast(null);setFailed(false);
  async function refresh(){
   if(!live||running||document.visibilityState==="hidden")return;
   running=true;
   try{
    const [f,h]=await Promise.all([api(base+"/updates").then(r=>r.json() as Promise<OrderUpdates>),selected?api(base+"/"+encodeURIComponent(selected)+"/tracking").then(r=>r.json() as Promise<OrderUpdates>):Promise.resolve({updates:[]})]);
    if(live){setFeed(f.updates);setHistory(orderTimeline(h.updates));setLast(new Date().toLocaleTimeString(locale));setFailed(false);}
   }catch(e){if(live){setFailed(true);if(e instanceof ApiError&&[401,403,404].includes(e.status)){setFeed([]);setHistory([]);setLast(null);}}}finally{running=false;}
  }
  void refresh();const timer=setInterval(()=>void refresh(),30000);const wake=()=>void refresh();document.addEventListener("visibilitychange",wake);
  return()=>{live=false;clearInterval(timer);document.removeEventListener("visibilitychange",wake);};
 },[base,selected,revision,locale]);
 const line=(e:OrderUpdate)=><span>{e.restaurantName} — {orderUpdateLabel(e,locale)} · <time dateTime={e.createdAt}>{new Date(e.createdAt).toLocaleString(locale)}</time></span>;
 return <section style={{border:"1px solid #cbd5d1",borderRadius:12,padding:16,display:"grid",gap:10}}><h2>{c.updates}</h2><small>{c.latest}</small><small>{c.notice}</small><button className="button" onClick={()=>setRevision(x=>x+1)}>{c.refresh}</button>
 {failed?<p role="alert">{c.stale}</p>:!last?<p>{c.loading}</p>:!feed.length?<p>{c.empty}</p>:null}{last&&<small>{c.sync}: {last}</small>}
 <ul style={{display:"grid",gap:8,paddingInlineStart:20}}>{feed.map(e=><li key={e.id}><button className="button" onClick={()=>onSelect(e.orderId)} style={{whiteSpace:"normal",textAlign:"start"}}>{line(e)}</button></li>)}</ul>
 {selected&&<div style={{borderTop:"1px solid #cbd5d1",paddingTop:12}}><h3>{c.timeline}</h3><small><bdi>{selected}</bdi></small><ol style={{paddingInlineStart:24}}>{history.map(e=><li key={e.id}>{line(e)}</li>)}</ol><button className="button" onClick={()=>onSelect(null)}>{c.close}</button></div>}</section>;
}
