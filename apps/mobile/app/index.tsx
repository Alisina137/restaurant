import {useEffect,useState} from "react";
import {ActivityIndicator,View,Text,Pressable,ScrollView,StyleSheet,Image} from "react-native";
import {router} from "expo-router";
import {SafeAreaView} from "react-native-safe-area-context";
import {Ionicons} from "@expo/vector-icons";
import {authClient} from "../src/auth-client";
import {floorRequest,FloorRequestError} from "../src/floor-api";
import {theme} from "../src/theme";
import {customerCopy,customerTabPaths,customerWorkspaceCopy,mobileEntryCopy,direction} from "@dineflow/shared";
import {useLocale} from "../src/locale";
export default function Index(){
 const {data,isPending}=authClient.useSession(),[retry,setRetry]=useState(0),[failed,setFailed]=useState(false),[denied,setDenied]=useState(false),[signOutError,setSignOutError]=useState(false),[busy,setBusy]=useState(false);
 const {locale,changeLocale}=useLocale(),c=customerCopy(locale),w=customerWorkspaceCopy(locale),id=data?.user.id,m=mobileEntryCopy(locale),rtl=direction(locale)==="rtl";
 useEffect(()=>{
  if(isPending||!id)return;let cancelled=false;const controller=new AbortController();setFailed(false);setDenied(false);
  void (async()=>{try{const person=await floorRequest<{role:string;user:{id:string}}>("/api/customer/me",{signal:controller.signal});if(person.role!=="customer"||person.user.id!==id){if(!cancelled){setDenied(true);setFailed(true);}return;}if(!cancelled)router.replace(customerTabPaths["customer-explore"]);return;}
  catch(e){if(cancelled)return;if(!(e instanceof FloorRequestError&&[401,403].includes(e.status))){setFailed(true);return;}}
  try{const ctx=await floorRequest<{needsActivation?:boolean;role:string;user:{id:string}}>("/api/context",{signal:controller.signal});if(cancelled)return;
   if(ctx.role!=="waiter"||ctx.user.id!==id){setDenied(true);setFailed(true);return;}
   router.replace(ctx.needsActivation?"/activate-account":"/(main)/home");
  }catch(e){if(!cancelled){setDenied(e instanceof FloorRequestError&&[401,403].includes(e.status));setFailed(true);}}})();
  return()=>{cancelled=true;controller.abort();};
 },[id,isPending,retry]);
 async function leave(){
  if(busy)return;setBusy(true);setSignOutError(false);
  try{const r=await authClient.signOut();if(r.error)throw Error("SIGNOUT_FAILED");}
  catch{setSignOutError(true);}finally{setBusy(false);}
 }
 if(!isPending&&!data)return <SafeAreaView style={s.root}><ScrollView contentContainerStyle={s.content}>
  <View style={s.hero}><View style={s.logo}><Image source={require("../assets/dine-icon.png")} style={{width:64,height:64,borderRadius:16}} accessibilityLabel="Dine"/></View><Text style={s.brand}>Dine</Text><Text accessibilityRole="header" style={s.title}>{m.title}</Text><Text style={s.description}>{m.choose}</Text></View>
  <View style={[s.locales,{flexDirection:rtl?"row-reverse":"row"}]}>{(["fa-AF","ps-AF","en"] as const).map(l=><Pressable accessibilityRole="button" accessibilityState={{selected:locale===l}} key={l} onPress={()=>changeLocale(l)} style={[s.locale,locale===l&&s.selected]}><Text style={s.localeText}>{l==="en"?"English":l==="fa-AF"?"دری":"پښتو"}</Text></Pressable>)}</View>
  {([{label:m.customer,hint:m.customerHint,path:customerTabPaths["customer-explore"],icon:"compass-outline"},{label:m.waiter,hint:m.waiterHint,path:"/sign-in",icon:"id-card-outline"}] as const).map(item=><Pressable accessibilityRole="button" key={item.path} onPress={()=>router.push(item.path)} style={[s.card,{flexDirection:rtl?"row-reverse":"row"}]}><View style={s.icon}><Ionicons name={item.icon} color={theme.brand} size={26}/></View><View style={{flex:1,gap:5}}><Text style={[s.cardTitle,{textAlign:rtl?"right":"left"}]}>{item.label}</Text><Text style={[s.hint,{textAlign:rtl?"right":"left"}]}>{item.hint}</Text></View><Ionicons name={rtl?"chevron-back":"chevron-forward"} color={theme.muted} size={18}/></Pressable>)}
  <Text style={s.foot}>{m.webOnly}</Text>
 </ScrollView></SafeAreaView>;
 if(failed)return <SafeAreaView style={s.root}><View style={s.content}><Text accessibilityRole="alert" style={s.cardTitle}>{denied?m.denied:w.unavailable}</Text>{!denied&&<Pressable accessibilityRole="button" onPress={()=>setRetry(v=>v+1)} style={s.locale}><Text style={s.localeText}>{w.retry}</Text></Pressable>}<Pressable accessibilityRole="button" disabled={busy} onPress={()=>void leave()} style={s.locale}><Text style={s.localeText}>{c.logout}</Text></Pressable>{signOutError&&<Text accessibilityRole="alert" style={{color:theme.danger}}>{m.signOutFailed}</Text>}</View></SafeAreaView>;
 return <View style={{flex:1,justifyContent:"center"}}><ActivityIndicator color={theme.brand} size="large"/></View>;
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:theme.background},content:{flexGrow:1,justifyContent:"center",padding:24,gap:16},hero:{alignItems:"center",gap:10,paddingVertical:16},logo:{width:66,height:66,borderRadius:22,backgroundColor:theme.surface,alignItems:"center",justifyContent:"center"},brand:{fontSize:32,fontWeight:"900",color:theme.brand},title:{fontSize:23,fontWeight:"800",color:theme.ink,textAlign:"center"},description:{fontSize:15,lineHeight:22,color:theme.muted,textAlign:"center"},locales:{gap:8,justifyContent:"center",flexWrap:"wrap"},locale:{paddingHorizontal:12,paddingVertical:11,borderWidth:1,borderColor:theme.border,borderRadius:20,backgroundColor:theme.surface},selected:{borderColor:theme.brand,backgroundColor:theme.brandSoft},localeText:{color:theme.brand,fontWeight:"700",textAlign:"center"},card:{alignItems:"center",gap:12,padding:16,minHeight:98,backgroundColor:theme.surface,borderWidth:1,borderColor:theme.border,borderRadius:18},icon:{width:48,height:48,borderRadius:14,backgroundColor:theme.brandSoft,alignItems:"center",justifyContent:"center"},cardTitle:{fontSize:18,fontWeight:"800",color:theme.ink},hint:{fontSize:13,lineHeight:19,color:theme.muted},foot:{fontSize:12,lineHeight:19,color:theme.muted,textAlign:"center",paddingTop:6}});
