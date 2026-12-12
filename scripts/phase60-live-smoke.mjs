import {pathToFileURL} from "node:url";
export const targets=[
 ["api_live","api","/api/health",200,"ok"],["api_database_ready","api","/api/health/ready",200,"ready"],
 ["anonymous_web_context","api","/api/web/context",401],["anonymous_mobile_context","api","/api/mobile/context",401],
 ["anonymous_activation_web","api","/api/restaurant-access/activation-context?surface=web",401],
 ["anonymous_activation_mobile","api","/api/restaurant-access/activation-context?surface=mobile",401],
 ["anonymous_customer","api","/api/customer/me",401],["anonymous_orders","api","/api/customer/orders",401],
 ["anonymous_reservations","api","/api/customer/reservations",401],["anonymous_favorites","api","/api/customer/reputation/favorites",401],
 ["web_login","web","/login",200],["web_activation","web","/activate-account",200],["web_waiter_notice","web","/mobile-access",200],
 ["public_directory","web","/restaurants",200],["customer_account","web","/customer",200],
 ["customer_orders","web","/customer/orders",200],["customer_bookings","web","/customer/reservations",200],
 ["customer_favorites","web","/customer/favorites",200],["staff_overview_shell","web","/app/overview",200],
 ["cashier_shell","web","/cashier/checks",200],["kitchen_shell","web","/kitchen/live",200],
 ["platform_shell","web","/platform/overview",200],["dev_launcher_absent","web","/dev/interfaces",404]
];
const origins={api:"https://dineflow-api-npd2.onrender.com",web:"https://dineflow-web.onrender.com"};
export async function runLiveSmoke(fetchImpl=globalThis.fetch){
 const results=[];
 for(const [id,surface,path,expected,body] of targets){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  let status=null,ok=false;
  try{
   const response=await fetchImpl(origins[surface]+path,{method:"GET",cache:"no-store",redirect:"manual",signal:controller.signal,credentials:"omit"});
   status=response.status;ok=status===expected;
   if(body)ok=ok&&(await response.json()).status===body;
   if(surface==="web"&&expected===200)ok=ok&&/text\/html/i.test(response.headers.get("content-type")??"");
  }catch{ok=false;}finally{clearTimeout(timer);}
  results.push({id,status,expected,ok});
 }
 return {checkedAt:new Date().toISOString(),passed:results.every(r=>r.ok),results,designation:"PUBLIC READ-ONLY SMOKE — NOT PRODUCTION APPROVAL",authenticatedJourneysVerified:false,physicalDeviceVerified:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const r=await runLiveSmoke();for(const row of r.results)console.log((row.ok?"PASS ":"FAIL ")+row.id+" HTTP "+(row.status??"unreachable")+" expected "+row.expected);
 console.log(r.designation+"; "+r.results.filter(x=>x.ok).length+"/"+r.results.length);
 process.exitCode=r.passed?0:1;
}
