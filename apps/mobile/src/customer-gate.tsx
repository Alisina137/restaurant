import {useCallback,useRef,useState,type ReactNode} from "react";
import {ActivityIndicator,AppState,Pressable,StyleSheet,Text,View} from "react-native";
import {router,useFocusEffect} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import {customerAccess,customerCopy,customerTabPaths,customerWorkspaceCopy,direction,type CustomerAccess} from "@dineflow/shared";
import {authClient} from "./auth-client";
import {floorRequest,FloorRequestError} from "./floor-api";
import {useLocale} from "./locale";
import {theme} from "./theme";
export type CustomerIdentity={role:"customer";user:{id:string;name:string;email:string}};
/** No private child is mounted until the current authenticated account is verified.
 * Recheck on every focus and foreground resume; discard late results on blur or account change. */
export function CustomerGate({children}:{children:ReactNode}){
 const {data,isPending}=authClient.useSession(),id=data?.user.id??null;
 const {locale}=useLocale(),c=customerWorkspaceCopy(locale),a=customerCopy(locale),rtl=direction(locale)==="rtl";
 const [result,setResult]=useState<{id:string|null;state:CustomerAccess}>({id:null,state:"checking"}),[retry,setRetry]=useState(0);
 const seq=useRef(0);
 useFocusEffect(useCallback(()=>{
  let active=true;
  async function verify(){const n=++seq.current;setResult({id,state:"checking"});if(isPending)return;if(!id){setResult({id,state:"guest"});return;}
   let state:CustomerAccess;try{state=customerAccess(id,await floorRequest<CustomerIdentity>("/api/customer/me"));}catch(e){state=customerAccess(id,undefined,e instanceof FloorRequestError?e.status:undefined);}
   if(active&&seq.current===n)setResult({id,state});
  }
  void verify();const sub=AppState.addEventListener("change",s=>{if(s==="active")void verify();else{seq.current++;if(active)setResult({id,state:"checking"});}});
  return()=>{active=false;seq.current++;sub.remove();setResult({id,state:"checking"});};
 },[id,isPending,retry]));
 const state=isPending||result.id!==id?"checking":result.state;
 if(state==="customer"&&id)return <View key={id} style={{flex:1}}>{children}</View>;
 if(state==="checking")return <View style={s.center}><ActivityIndicator color={theme.brand} size="large"/></View>;
 const action=state==="guest"?()=>router.push("/customer-account"):state==="denied"?()=>router.replace("/"):()=>setRetry(v=>v+1);
 return <View style={s.center}><View style={s.card}><Ionicons name={state==="guest"?"person-circle-outline":state==="denied"?"lock-closed-outline":"cloud-offline-outline"} size={42} color={theme.brand}/><Text accessibilityRole="header" style={[s.title,{textAlign:rtl?"right":"left"}]}>{state==="guest"?c.guest:state==="denied"?c.denied:c.unavailable}</Text><Pressable accessibilityRole="button" style={s.button} onPress={action}><Text style={s.white}>{state==="guest"?a.login:state==="denied"?c.home:c.retry}</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>router.navigate(customerTabPaths["customer-explore"])}><Text style={s.link}>{c.continue}</Text></Pressable></View></View>;
}
const s=StyleSheet.create({center:{flex:1,justifyContent:"center",padding:22,backgroundColor:theme.background},card:{padding:20,gap:16,borderRadius:18,backgroundColor:theme.surface,borderWidth:1,borderColor:theme.border},title:{fontSize:17,lineHeight:26,color:theme.ink,fontWeight:"600"},button:{backgroundColor:theme.brand,padding:12,minHeight:48,justifyContent:"center",alignItems:"center",borderRadius:10},white:{color:"#fff",fontWeight:"700"},link:{color:theme.brand,fontWeight:"700",textAlign:"center",paddingVertical:10}});
