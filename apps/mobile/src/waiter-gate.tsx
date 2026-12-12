import {useCallback,useRef,useState,type ReactNode} from "react";
import {ActivityIndicator,AppState,Pressable,StyleSheet,Text,View} from "react-native";
import {router,useFocusEffect} from "expo-router";
import {customerWorkspaceCopy,createReadFlight,mobileEntryCopy,mobileWaiterMayMount,mobileWaiterState,type MobileWaiterState} from "@dineflow/shared";
import {authClient} from "./auth-client";import {floorRequest,FloorRequestError} from "./floor-api";import {theme} from "./theme";import {useLocale} from "./locale";
type Context={role:string;user:{id:string};needsActivation?:boolean};
export function WaiterGate({children,activation=false}:{children:ReactNode;activation?:boolean}){
 const {data,isPending}=authClient.useSession(),id=data?.user.id??null;
 const {locale}=useLocale(),c=mobileEntryCopy(locale),w=customerWorkspaceCopy(locale);
 const [result,setResult]=useState<{id:string|null;state:MobileWaiterState}>({id:null,state:"checking"}),[retry,setRetry]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const sequence=useRef(0),signingOut=useRef(false);
 useFocusEffect(useCallback(()=>{
  let active=true;const flight=createReadFlight();
  async function verify(){
   if(!active||AppState.currentState==="background")return;
   if(isPending){setResult({id,state:"checking"});return;}
   const ticket=flight.start();if(!ticket)return;
   const n=++sequence.current;setResult({id,state:"checking"});
   if(!id){setResult({id,state:"guest"});flight.finish(ticket);return;}
   let state:MobileWaiterState;try{state=mobileWaiterState(id,await floorRequest<Context>(activation?"/api/restaurant-access/activation-context?surface=mobile":"/api/mobile/context",{signal:ticket.signal}));}
   catch(e){state=mobileWaiterState(id,undefined,e instanceof FloorRequestError?e.status:undefined,e instanceof FloorRequestError?e.code:undefined);}
   if(active&&sequence.current===n&&flight.isCurrent(ticket))setResult({id,state});flight.finish(ticket);
  }
  void verify();const sub=AppState.addEventListener("change",s=>{if(s==="active")void verify();else{sequence.current++;flight.cancel();if(active)setResult({id,state:"checking"});}});
  return()=>{active=false;sequence.current++;flight.cancel();sub.remove();};
 },[id,isPending,activation,retry]));
 const state=isPending||result.id!==id?"checking":result.state;
 if(id&&mobileWaiterMayMount(state,activation))return <View key={id} style={{flex:1}}>{children}</View>;
 if(state==="checking")return <View style={s.center}><ActivityIndicator color={theme.brand} size="large"/><Text style={s.text}>{c.checking}</Text></View>;
 async function leave(){if(signingOut.current)return;signingOut.current=true;setBusy(true);setError(false);try{const r=await authClient.signOut();if(r.error)throw Error("SIGNOUT_FAILED");router.replace("/");}catch{setError(true);}finally{signingOut.current=false;setBusy(false);}}
 const action=state==="guest"?()=>router.replace("/sign-in"):state==="activation"?()=>router.replace("/activate-account"):state==="ready"?()=>router.replace("/(main)/home"):()=>setRetry(n=>n+1);
 return <View style={s.center}><Text accessibilityRole="alert" style={s.text}>{state==="guest"?w.guest:state==="unavailable"?w.unavailable:state==="activation"?c.activation:state==="ready"?c.checking:c.denied}</Text>
 {state!=="denied"&&<Pressable accessibilityRole="button" onPress={action} style={s.button}><Text style={s.white}>{state==="guest"?c.waiter:state==="activation"?c.activation:state==="ready"?c.waiter:w.retry}</Text></Pressable>}
 {id?<Pressable accessibilityRole="button" disabled={busy} onPress={()=>void leave()} style={s.link}><Text style={s.linkText}>{c.switchAccount}</Text></Pressable>:<Pressable accessibilityRole="button" onPress={()=>router.replace("/")} style={s.link}><Text style={s.linkText}>{c.back}</Text></Pressable>}
 {error&&<Text accessibilityRole="alert" style={{color:theme.danger}}>{c.signOutFailed}</Text>}</View>;
}
const s=StyleSheet.create({center:{flex:1,justifyContent:"center",padding:24,gap:18,backgroundColor:theme.background},text:{fontSize:17,lineHeight:26,color:theme.ink,textAlign:"center"},button:{minHeight:48,borderRadius:12,backgroundColor:theme.brand,alignItems:"center",justifyContent:"center"},white:{color:"#fff",fontWeight:"700"},link:{padding:12,alignItems:"center"},linkText:{color:theme.brand,fontWeight:"700"}});
