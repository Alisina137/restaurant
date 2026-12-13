"use client";
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {Compass,Receipt,CalendarDays,Heart,UserRound,UtensilsCrossed,ShieldCheck,CloudOff} from "lucide-react";
import {customerAccess,customerCopy,customerWebPaths,customerWebTab,customerWorkspaceCopy,direction,createReadFlight,type CustomerAccess,type CustomerWebTab} from "@dineflow/shared";
import {AuthLanguage,AuthLocaleProvider,useAuthLocale} from "@/components/ui/auth-ui";
import {authClient} from "@/lib/auth-client";
import {api,ApiError} from "@/lib/context";
type CustomerIdentity={role:"customer";user:{id:string;name:string;email:string}};
type IdentityState={state:CustomerAccess;person:CustomerIdentity|null;refresh:()=>void};
const IdentityContext=createContext<IdentityState|null>(null);
export function useCustomerIdentity(){const value=useContext(IdentityContext);if(!value)throw Error("Customer workspace provider required");return value;}
function CustomerIdentityProvider({children}:{children:ReactNode}){
 const {data,isPending,error}=authClient.useSession(),id=data?.user.id??null;
 const path=usePathname(),[revision,setRevision]=useState(0),seq=useRef(0);
 const [result,setResult]=useState<{id:string|null;path:string;state:CustomerAccess;person:CustomerIdentity|null}>({id:null,path:"",state:"checking",person:null});
 useEffect(()=>{let active=true;const flight=createReadFlight();
 function clear(){seq.current++;flight.cancel();setResult({id,path,state:"checking",person:null});}
 async function verify(){if(!active||document.visibilityState==="hidden"||isPending){clear();return;}
 const controller:AbortController|null=flight.start();if(!controller)return;const n=++seq.current;setResult({id,path,state:"checking",person:null});
 if(!id){setResult({id,path,state:error?"unavailable":"guest",person:null});flight.finish(controller);return;}
 let state:CustomerAccess,person:CustomerIdentity|null=null;
 try{const value=await (await api("/api/customer/me",{signal:controller.signal})).json() as CustomerIdentity;state=customerAccess(id,value);if(state==="customer")person=value;}
 catch(e){state=customerAccess(id,undefined,e instanceof ApiError?e.status:undefined);}
 if(active&&seq.current===n&&flight.isCurrent(controller))setResult({id,path,state,person});flight.finish(controller);}
 const wake=()=>{if(document.visibilityState==="hidden")clear();else void verify();};
 void verify();window.addEventListener("focus",wake);window.addEventListener("pageshow",wake);window.addEventListener("pagehide",clear);document.addEventListener("visibilitychange",wake);
 return()=>{active=false;seq.current++;flight.cancel();window.removeEventListener("focus",wake);window.removeEventListener("pageshow",wake);window.removeEventListener("pagehide",clear);document.removeEventListener("visibilitychange",wake);};
 },[id,isPending,error,path,revision]);
 const state=isPending||result.id!==id||result.path!==path?"checking":result.state;
 return <IdentityContext.Provider value={{state,person:state==="customer"?result.person:null,refresh:()=>setRevision(v=>v+1)}}>{children}</IdentityContext.Provider>;
}
const tabs=[["explore",Compass],["orders",Receipt],["bookings",CalendarDays],["favorites",Heart],["account",UserRound]] as const;
function CustomerFrame({children}:{children:ReactNode}){
 const {locale,setLocale}=useAuthLocale(),c=customerWorkspaceCopy(locale),a=customerCopy(locale),active=customerWebTab(usePathname());
 return <div className="customer-workspace" dir={direction(locale)}><header className="cw-header"><div className="cw-header-inner"><Link className="cw-brand" href={customerWebPaths.explore}><span className="cw-brand-mark"><img src="/dine-icon.png" alt="" width={32} height={32} style={{borderRadius:8}}/></span>Dine</Link><nav className="cw-nav" aria-label={a.customer}>{tabs.map(([tab,Icon])=><Link key={tab} href={customerWebPaths[tab]} aria-current={active===tab?"page":undefined}><Icon size={19} aria-hidden="true"/><span>{c[tab]}</span></Link>)}</nav><div className="cw-tools"><AuthLanguage id="customer-workspace-language" locale={locale} onChange={setLocale}/><Link className="cw-staff" href="/login">{a.staff}</Link></div></div></header><div className="cw-content">{children}</div></div>;
}
export function CustomerWorkspace({children}:{children:ReactNode}){return <AuthLocaleProvider><CustomerIdentityProvider><CustomerFrame>{children}</CustomerFrame></CustomerIdentityProvider></AuthLocaleProvider>;}
export function CustomerWebGate({children,tab}:{children:ReactNode;tab:Exclude<CustomerWebTab,"explore"|"account">}){
 const {state,person,refresh}=useCustomerIdentity(),{locale}=useAuthLocale(),c=customerWorkspaceCopy(locale),a=customerCopy(locale);
 if(state==="customer"&&person)return <div key={person.user.id}>{children}</div>;
 return <main className="cw-page"><h1>{c[tab]}</h1><section className="cw-gate" aria-busy={state==="checking"}>
 {state==="checking"?<p role="status"><span className="spinner" aria-hidden="true"/> {a.busy}</p>:<>
 {state==="denied"?<ShieldCheck size={32} aria-hidden="true"/>:state==="unavailable"?<CloudOff size={32} aria-hidden="true"/>:<UserRound size={32} aria-hidden="true"/>}
 <p role={state==="guest"?"status":"alert"}>{state==="guest"?c.guest:state==="denied"?c.denied:c.unavailable}</p>
 {state==="unavailable"?<button className="button button-primary" onClick={refresh}>{c.retry}</button>:<Link className="button button-primary" href={state==="guest"?"/customer?next="+encodeURIComponent(customerWebPaths[tab]):"/customer"}>{state==="guest"?a.login:c.account}</Link>}
 <Link className="button" href="/restaurants">{c.continue}</Link></>}</section></main>;
}
