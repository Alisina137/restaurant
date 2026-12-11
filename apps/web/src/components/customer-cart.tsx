"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {addCartEntry,cartCopy,onlineOrderCopy,cartKey,makeCartEntry,menuName,menuPrice,readCart,selectCartOption,type OnlineOrder,type CustomerCartEntry,type CustomerCartQuote,type Locale,type PublicMenuItem} from "@dineflow/shared";
import {api,ApiError} from "@/lib/context";

export function useCustomerCart(slug:string){
 const key="dineflow.cart.v1."+slug;
 const [entries,setEntries]=useState<CustomerCartEntry[]>([]),[loadedKey,setLoadedKey]=useState(""),[storageError,setStorageError]=useState(false);
 const ready=loadedKey===key;
 useEffect(()=>{try{setEntries(readCart(localStorage.getItem(key)));setStorageError(false);}catch{setEntries([]);setStorageError(true);}setLoadedKey(key);},[key]);
 function change(next:CustomerCartEntry[]){if(!ready)return;setEntries(next);try{localStorage.setItem(key,JSON.stringify(next));setStorageError(false);}catch{setStorageError(true);}}
 return {entries:ready?entries:[],ready,storageError,change};
}
export function DishCartForm({slug,item,locale,entries,onChange,onCart}:{slug:string;item:PublicMenuItem;locale:Locale;entries:CustomerCartEntry[];onChange:(next:CustomerCartEntry[])=>void;onCart:()=>void}){
 const c=cartCopy(locale),[selected,setSelected]=useState<Record<string,string[]>>({}),[quantity,setQuantity]=useState(1),[note,setNote]=useState(""),[error,setError]=useState(false);
 const entry=makeCartEntry(item,selected,quantity,note);
 function add(){if(!entry)return;try{if(localStorage.getItem("dineflow.online-pending.v1."+slug)){onCart();return;}}catch{setError(true);return;}const next=addCartEntry(entries,entry);if(!next){setError(true);return;}onChange(next);onCart();}
 return <div className="customer-cart-form">{item.groups.map(g=><fieldset key={g.id}><legend>{menuName(g,locale)} ({g.minSelections}–{g.maxSelections})</legend>{g.options.map(o=><label key={o.id} className="cart-choice"><input type="checkbox" checked={(selected[g.id]??[]).includes(o.id)} onChange={()=>setSelected(s=>selectCartOption(s,g,o.id))}/><span>{menuName(o,locale)} · <bdi>{menuPrice(o.deltaMinor,locale)}</bdi></span></label>)}</fieldset>)}
 <label>{c.quantity}<input type="number" min={1} max={99} value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></label><label>{c.note}<textarea maxLength={250} value={note} onChange={e=>setNote(e.target.value)}/></label>
 {error&&<p role="alert">{c.limit}</p>}
 <button disabled={!entry} onClick={add}>{c.add}{entry?" · "+menuPrice(entry.unitMinor*quantity,locale):""}</button>{!entry&&!item.soldOut&&<small>{c.required}</small>}</div>;
}
export function CustomerCartPanel({slug,locale,entries,onChange,onBack,storageError}:{slug:string;locale:Locale;entries:CustomerCartEntry[];onChange:(next:CustomerCartEntry[])=>void;onBack:()=>void;storageError:boolean}){
 const c=cartCopy(locale),[quote,setQuote]=useState<CustomerCartQuote|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[login,setLogin]=useState(false);
 const o=onlineOrderCopy(locale),pendingKey="dineflow.online-pending.v1."+slug;
 const [pending,setPending]=useState(""),[pendingReady,setPendingReady]=useState(false),[receipt,setReceipt]=useState<OnlineOrder|null>(null),[orderError,setOrderError]=useState(""),[sending,setSending]=useState(false);
 const submitLock=useRef(false);
 useEffect(()=>{const read=()=>{try{setPending(localStorage.getItem(pendingKey)??"");setPendingReady(true);}catch{setOrderError(o.error);}};read();window.addEventListener("storage",read);return()=>window.removeEventListener("storage",read);},[pendingKey]);
 async function submit(){
  if(submitLock.current||!pendingReady)return;
  let token:string|undefined;try{token=localStorage.getItem(pendingKey)||pending||quote?.orderToken;}catch{setOrderError(o.error);return;}if(!token)return;
  submitLock.current=true;setSending(true);setOrderError("");
  try{
   localStorage.setItem(pendingKey,token);setPending(token);
   const r=await api("/api/customer/orders/submit/"+encodeURIComponent(slug),{method:"POST",body:JSON.stringify({token,lines:entries.map(e=>e.line)})});
   setReceipt(await r.json() as OnlineOrder);
  }catch(e){
   if(e instanceof ApiError&&[404,409].includes(e.status)){try{localStorage.removeItem(pendingKey);setPending("");setQuote(null);}catch{}setOrderError(o.unavailable);}
   else if(e instanceof ApiError&&[401,403].includes(e.status)){setLogin(true);setOrderError(c.signIn);}
   else setOrderError(o.uncertain);
  }finally{submitLock.current=false;setSending(false);}
 }
 function acknowledge(){if(!receipt)return;try{if(localStorage.getItem(pendingKey)!==pending){setOrderError(o.uncertain);return;}onChange([]);localStorage.removeItem(pendingKey);setPending("");setReceipt(null);setQuote(null);}catch{setOrderError(o.error);}}
 const seq=useRef(0);
 const fingerprint=JSON.stringify(entries);
 useEffect(()=>{seq.current++;setQuote(null);setError("");setLogin(false);setBusy(false);return()=>{seq.current++;};},[slug,fingerprint]);
 async function check(review:boolean){if(!entries.length||busy||pending||!pendingReady)return;const n=++seq.current;setBusy(true);setError("");setLogin(false);setQuote(null);
  try{const r=await api("/api/public/restaurants/"+encodeURIComponent(slug)+"/menu/cart/"+(review?"review":"quote"),{method:"POST",body:JSON.stringify({lines:entries.map(e=>e.line)})});const v=await r.json() as CustomerCartQuote;if(seq.current===n)setQuote(v);}
  catch(e){if(seq.current===n){if(e instanceof ApiError&&(e.status===401||e.status===403)){setLogin(true);setError(c.signIn);}else setError(e instanceof ApiError&&[400,404,409].includes(e.status)?c.stale:c.error);}}
  finally{if(seq.current===n)setBusy(false);}
 }
 const total=entries.reduce((n,e)=>n+e.unitMinor*e.line.quantity,0);
 return <section className="directory-detail customer-cart"><button disabled={sending} onClick={onBack}>{c.back}</button><h2>{c.cart}</h2><p><Link href="/customer/orders">{o.mine}</Link></p>{receipt?<div role="status"><h3>{o.received}</h3><p>{receipt.id}</p><p>{o[receipt.status]} · {menuPrice(receipt.subtotalMinor,locale)}</p><button onClick={acknowledge}>{o.done}</button></div>:null}{orderError&&<p role="alert">{orderError}</p>}{pending&&!receipt&&<p>{o.uncertain} <button disabled={sending} onClick={()=>void submit()}>{sending?o.sending:o.retry}</button></p>}{storageError&&<p role="alert">{c.storage}</p>}{!entries.length?<p>{c.empty}</p>:<>
 {entries.map((e,i)=><article key={cartKey(e)+i} className="cart-line"><div><h3>{menuName(e.name,locale)}</h3>{e.optionNames.map((o,j)=><small key={j}>{menuName(o,locale)} · </small>)}{e.line.note&&<p>{e.line.note}</p>}<p><bdi>{menuPrice((quote?.lines[i]?.lineTotalMinor??e.unitMinor*e.line.quantity),locale)}</bdi></p></div><div className="cart-actions"><label>{c.quantity}<input disabled={!!pending||!pendingReady||sending} aria-label={c.quantity} type="number" min={1} max={99} value={e.line.quantity} onChange={ev=>{const quantity=Number(ev.target.value);if(Number.isInteger(quantity)&&quantity>=1&&quantity<=99)onChange(entries.map((x,j)=>j===i?{...x,line:{...x.line,quantity}}:x));}}/></label><button disabled={!!pending||!pendingReady||sending} onClick={()=>onChange(entries.filter((_,j)=>j!==i))}>{c.remove}</button></div></article>)}
 <p><strong>{quote?c.total:c.subtotal}: <bdi>{menuPrice(quote?.subtotalMinor??total,locale)}</bdi></strong></p>
 {quote&&<p role="status">{quote.checkoutReviewed?c.review:c.verified} · {new Date(quote.checkedAt).toLocaleTimeString()}</p>}{error&&<p role="alert">{error}</p>}{login&&<p><Link href={"/customer?restaurant="+encodeURIComponent(slug)}>{c.account}</Link></p>}
 <div className="cart-actions"><button disabled={busy||!!pending||!pendingReady||sending} onClick={()=>void check(false)}>{busy?c.busy:c.quote}</button><button disabled={busy||!!pending||!pendingReady||sending} onClick={()=>void check(true)}>{c.review}</button><button disabled={busy||!!pending||!pendingReady||sending} onClick={()=>onChange([])}>{c.clear}</button></div>
 {quote?.checkoutReviewed&&!pending&&!receipt&&<div>{quote.orderToken?<><p>{o.confirm}</p><button disabled={sending||!pendingReady} onClick={()=>void submit()}>{o.submit}</button></>:<p>{o.unavailable}</p>}</div>}
 </>}<p>{o.pending}</p></section>;
}
