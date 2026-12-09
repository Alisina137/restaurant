"use client";
import {useState,type FormEvent} from "react";
import {ShieldCheck,KeyRound,UserRoundPlus,Building2,Eye,EyeOff} from "lucide-react";
import {type Locale} from "@dineflow/shared";
import {jsonRequest} from "@/lib/phase2-api";

const w=(l:Locale,en:string,fa:string,ps:string)=>l==="en"?en:l==="ps-AF"?ps:fa;
type Credentials={username:string;temporaryPassword:string;requiresActivation:true};
function OneTimeCredentials({locale,restaurant,credentials,onFinish}:{locale:Locale;
 restaurant:string;credentials:Credentials;onFinish:()=>void}){
 const [visible,setVisible]=useState(false);
 return <div className="settings-card" role="status" style={{marginTop:14,display:"grid",gap:10}}>
   <div style={{display:"flex",alignItems:"center",gap:9}}><KeyRound size={22}/>
    <h3>{w(locale,"One-time account delivery","تحویل یک‌باره حساب","د یو ځل حساب سپارل")}</h3>
   </div>
   <p className="form-hint">{w(locale,
    "Give these credentials only to the intended person using a secure private channel. They disappear from this page after you finish and cannot be retrieved later.",
    "این مشخصات را تنها به شخص مربوط از راه امن و خصوصی بدهید. پس از بستن دیگر قابل بازیابی نیستند.",
    "دا معلومات یوازې اړوند کس ته په خوندي خصوصي ډول ورکړئ. د تړلو وروسته بیا نه ښکاري.")}</p>
   <div className="field"><label>{w(locale,"Restaurant code","کد رستورانت","د رستورانت کوډ")}</label>
    <input dir="ltr" readOnly value={restaurant}/></div>
   <div className="field"><label>{w(locale,"Temporary username","نام کاربری موقت","لنډمهالی کارن نوم")}</label>
    <input dir="ltr" readOnly value={credentials.username}/></div>
   <div className="field"><label>{w(locale,"One-time password","رمز یک‌بارمصرف","یو ځل پټنوم")}</label>
    <div style={{display:"flex",gap:8}}>
     <input dir="ltr" readOnly type={visible?"text":"password"} value={credentials.temporaryPassword}
      aria-label="One-time password"/>
     <button type="button" className="button" aria-pressed={visible}
      onClick={()=>setVisible(x=>!x)}>
      {visible?<EyeOff size={17}/>:<Eye size={17}/>}
      {w(locale,visible?"Hide":"Reveal",visible?"پنهان":"نمایش",visible?"پټ":"ښکاره")}
     </button>
    </div>
   </div>
   <p className="form-hint"><ShieldCheck size={17}/>
    {w(locale,"First login requires a NEW username AND password.",
      "در اولین ورود باید نام کاربری و رمز جدید تعیین شود.",
      "په لومړي ننوتلو کې نوی نوم او پټنوم دواړه اړین دي.")}</p>
   <button type="button" className="button button-primary" onClick={onFinish}>
    {w(locale,"Credentials delivered — close","مشخصات تحویل شد — بستن","معلومات وسپارل شول — بند کړئ")}
   </button>
  </div>;
}
export function ProvisionRestaurantPanel({locale}:{locale:Locale}){
 const [name,setName]=useState(""),[slug,setSlug]=useState(""),
  [locationName,setLocationName]=useState("Main branch"),[city,setCity]=useState("Kabul"),
  [ownerName,setOwnerName]=useState(""),[ownerUsername,setOwnerUsername]=useState("");
 const [created,setCreated]=useState<{restaurant:{slug:string};owner:Credentials}|null>(null),
  [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e:FormEvent){
  e.preventDefault();if(busy||created)return;
  setBusy(true);setError("");
  try{
   const data=await jsonRequest<{restaurant:{slug:string};owner:Credentials}>(
    "/api/platform/provisioning/restaurants",{method:"POST",
     body:JSON.stringify({name,slug:slug.trim().toLowerCase(),locationName,city,ownerName,
      ownerUsername:ownerUsername.trim().toLowerCase()})});
   setCreated(data);
  }catch{setError(w(locale,"Could not provision. Check restaurant code, username and existing records.",
    "ساخت حساب ممکن نشد. کد رستورانت و نام کاربری را بررسی کنید.",
    "حساب جوړ نه شو. د رستورانت کوډ او نوم وګورئ."));}
  finally{setBusy(false);}
 }
 return <section className="settings-card" style={{marginBottom:19}}>
  <div style={{display:"flex",alignItems:"center",gap:9}}><Building2 size={22}/>
   <h2>{w(locale,"Register a restaurant and owner","ثبت رستورانت و مالک","رستورانت او مالک ثبتول")}</h2>
  </div>
  <p className="muted">{w(locale,
   "Platform administrator only. Restaurant owners never self-register.",
   "فقط مدیر پلتفرم. مالکان نمی‌توانند خودشان ثبت‌نام کنند.",
   "یوازې د پلاتفورم مدیر. مالکان په خپله نه شي ثبتېدای.")}</p>
  {created?<OneTimeCredentials locale={locale} restaurant={created.restaurant.slug}
    credentials={created.owner} onFinish={()=>{setCreated(null);setName("");setSlug("");setOwnerName("");setOwnerUsername("");}}/>:
   <form onSubmit={e=>void submit(e)} className="form-grid">
    {([
      ["name",name,setName,w(locale,"Restaurant name","نام رستورانت","د رستورانت نوم")],
      ["slug",slug,setSlug,w(locale,"Restaurant code","کد رستورانت","د رستورانت کوډ")],
      ["location",locationName,setLocationName,w(locale,"Branch name","نام شعبه","د څانګې نوم")],
      ["city",city,setCity,w(locale,"City","شهر","ښار")],
      ["owner-name",ownerName,setOwnerName,w(locale,"Owner full name","نام کامل مالک","د مالک بشپړ نوم")],
      ["owner-username",ownerUsername,setOwnerUsername,w(locale,"Temporary owner username","نام کاربری موقت مالک","د مالک لنډمهالی نوم")]
    ] as const).map(([id,value,change,label])=>
     <div className="field" key={id}><label htmlFor={"provision-"+id}>{label}</label>
      <input id={"provision-"+id} required maxLength={id==="slug"?48:id==="name"?100:80}
       dir={id==="slug"||id==="owner-username"?"ltr":undefined}
       value={value} onChange={e=>change(e.target.value)}/></div>)}
    {error&&<p role="alert" className="form-error">{error}</p>}
    <button type="submit" className="button button-primary" disabled={busy}>
     <UserRoundPlus size={18}/>{busy?w(locale,"Creating…","در حال ساخت…","جوړېږي…"):
      w(locale,"Create restaurant and one-time owner access","ساخت رستورانت و حساب موقت مالک","رستورانت او د مالک لنډمهالی حساب جوړ کړئ")}
    </button>
   </form>}
 </section>;
}
export function ProvisionEmployeePanel({locale,afterCreate}:{locale:Locale;afterCreate?:()=>void}){
 const [name,setName]=useState(""),[username,setUsername]=useState(""),
  [role,setRole]=useState("waiter"),[created,setCreated]=useState<{
   restaurant:string;employee:Credentials}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e:FormEvent){
  e.preventDefault();if(busy||created)return;
  setBusy(true);setError("");
  try{
   const data=await jsonRequest<{restaurant:string;employee:Credentials}>(
    "/api/tenant/provisioning/employees",{method:"POST",
     body:JSON.stringify({name,username:username.trim().toLowerCase(),role})});
   setCreated(data);afterCreate?.();
  }catch{setError(w(locale,"Could not issue employee credentials. Check the name, username and staff limit.",
    "صدور حساب ممکن نشد. نام، نام کاربری و محدودیت کارمندان را بررسی کنید.",
    "حساب جوړ نه شو. نوم، کارن نوم او د کارکوونکو حد وګورئ."));}
  finally{setBusy(false);}
 }
 return <section className="settings-card" style={{marginBottom:20}}>
  <h2>{w(locale,"Create employee access","ایجاد حساب کارمند","د کارکوونکي حساب جوړول")}</h2>
  <p className="muted">{w(locale,
   "Only the restaurant owner can issue one-time credentials; employees must change both fields when first signing in.",
   "تنها مالک می‌تواند مشخصات موقت صادر کند؛ کارمند باید هر دو را در اولین ورود تغییر دهد.",
   "یوازې مالک لنډمهالي معلومات ورکولی شي؛ کارکوونکی باید په لومړي ننوتلو کې دواړه بدل کړي.")}</p>
  {created?<OneTimeCredentials locale={locale} restaurant={created.restaurant}
    credentials={created.employee} onFinish={()=>{setCreated(null);setName("");setUsername("");}}/>:
   <form className="form-grid" onSubmit={e=>void submit(e)}>
    <div className="field"><label htmlFor="provision-employee-name">{w(locale,"Employee name","نام کارمند","د کارکوونکي نوم")}</label>
     <input id="provision-employee-name" required minLength={2} maxLength={80}
      value={name} onChange={e=>setName(e.target.value)}/></div>
    <div className="field"><label htmlFor="provision-employee-username">{w(locale,"One-time username","نام کاربری موقت","لنډمهالی کارن نوم")}</label>
     <input id="provision-employee-username" dir="ltr" required minLength={3} maxLength={30}
      value={username} onChange={e=>setUsername(e.target.value)}/></div>
    <div className="field"><label htmlFor="provision-employee-role">{w(locale,"Employee role","نقش کارمند","د کارکوونکي رول")}</label>
     <select id="provision-employee-role" value={role} onChange={e=>setRole(e.target.value)}>
      {(["manager","cashier","kitchen","waiter"] as const).map(x=>
       <option key={x} value={x}>{x}</option>)}</select></div>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <button type="submit" className="button button-primary" disabled={busy}>
     <UserRoundPlus size={18}/>{busy?w(locale,"Creating…","در حال ساخت…","جوړېږي…"):
      w(locale,"Issue one-time credentials","صدور مشخصات موقت","لنډمهالي معلومات جوړ کړئ")}
    </button>
   </form>}
 </section>;
}

/** Recovery is owner- or platform-initiated and revokes every old session.
 * One-time credentials are never stored in browser persistence or displayed
 * again after this component is closed. */
export function ResetProvisionedCredentials({locale,restaurantId,employeeUserId}:{
 locale:Locale;restaurantId?:string;employeeUserId?:string;
}){
 const [issued,setIssued]=useState<{restaurant:string;credentials:Credentials}|null>(null),
  [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function reset(){
  if(busy||issued)return;
  const warning=w(locale,
   "Resetting will immediately sign this person out on every device. Continue only after confirming their identity.",
   "با بازنشانی، این شخص فوراً از همه دستگاه‌ها خارج می‌شود. تنها پس از تأیید هویت او ادامه دهید.",
   "بیا جوړول دا کس له ټولو وسیلو وباسي. یوازې د هویت تر تایید وروسته دوام ورکړئ.");
  if(!window.confirm(warning))return;
  setBusy(true);setError("");
  try{
   if(!restaurantId&&!employeeUserId)throw Error("MISSING_TARGET");
   const url=restaurantId?
    "/api/platform/provisioning/restaurants/"+encodeURIComponent(restaurantId)+"/owner-reset":
    "/api/tenant/provisioning/employees/"+encodeURIComponent(employeeUserId!)+"/reset";
   const result=await jsonRequest<{restaurant:string;owner?:Credentials;employee?:Credentials}>(
    url,{method:"POST",body:"{}"});
   const credentials=result.owner??result.employee;
   if(!credentials)throw Error("MISSING_CREDENTIALS");
   setIssued({restaurant:result.restaurant,credentials});
  }catch{
   setError(w(locale,"Reset unavailable. This may be a historical account that requires separate recovery.",
    "بازنشانی در دسترس نیست. شاید این حساب قدیمی باشد و بازیابی جداگانه بخواهد.",
    "بیا جوړول نه کېږي. دا ښايي پخوانی حساب وي او بېله بیا رغونه وغواړي."));
  }finally{setBusy(false);}
 }
 return <div>
  {issued?<OneTimeCredentials locale={locale} restaurant={issued.restaurant}
     credentials={issued.credentials} onFinish={()=>setIssued(null)}/>:
   <button type="button" className="button button-small" disabled={busy}
    onClick={()=>void reset()}><KeyRound size={16}/>
    {busy?w(locale,"Resetting…","در حال بازنشانی…","بیا جوړېږي…"):
     w(locale,"Reissue one-time access","صدور مجدد دسترسی موقت","نوي لنډمهالي معلومات")}</button>}
  {error&&<p role="alert" className="form-error">{error}</p>}
 </div>;
}
