import {useEffect,useState} from "react";
import {ActivityIndicator,View,Text,Pressable} from "react-native";
import {router} from "expo-router";
import {authClient} from "../src/auth-client";
import {floorRequest,FloorRequestError} from "../src/floor-api";
import {theme} from "../src/theme";
import {customerCopy,customerTabPaths,customerWorkspaceCopy} from "@dineflow/shared";
import {useLocale} from "../src/locale";
export default function Index(){
 const {data,isPending}=authClient.useSession(),[retry,setRetry]=useState(0),[failed,setFailed]=useState(false);
 const {locale,changeLocale}=useLocale(),c=customerCopy(locale),w=customerWorkspaceCopy(locale),id=data?.user.id;
 useEffect(()=>{
  if(isPending||!id)return;let cancelled=false;setFailed(false);
  void (async()=>{try{await floorRequest("/api/customer/me");if(!cancelled)router.replace(customerTabPaths["customer-explore"]);return;}
  catch(e){if(cancelled)return;if(!(e instanceof FloorRequestError&&[401,403].includes(e.status))){setFailed(true);return;}}
  try{const ctx=await floorRequest<{needsActivation?:boolean;role:string}>("/api/context");if(cancelled)return;
   if(ctx.role!=="waiter"){setFailed(true);return;}
   router.replace(ctx.needsActivation?"/activate-account":"/(main)/home");
  }catch{if(!cancelled)setFailed(true);}})();
  return()=>{cancelled=true;};
 },[id,isPending,retry]);
 if(!isPending&&!data)return <View style={{flex:1,justifyContent:"center",padding:24,gap:18,backgroundColor:theme.background}}>
  <Text style={{fontSize:34,fontWeight:"800",color:theme.brand}}>DineFlow</Text>
  <View style={{flexDirection:"row",gap:18}}>{(["fa-AF","ps-AF","en"] as const).map(l=><Pressable key={l} onPress={()=>changeLocale(l)}><Text style={{color:theme.brand,paddingVertical:12}}>{l==="en"?"English":l==="fa-AF"?"دری":"پښتو"}</Text></Pressable>)}</View>
  {([{label:c.customer,path:customerTabPaths["customer-explore"]},{label:c.waiter,path:"/sign-in"}] as const).map(item=><Pressable accessibilityRole="button" key={item.path} onPress={()=>router.push(item.path)} style={{minHeight:70,padding:18,backgroundColor:theme.surface,borderWidth:1,borderColor:theme.border,borderRadius:16,justifyContent:"center"}}><Text style={{fontSize:20,fontWeight:"700",color:theme.ink}}>{item.label}</Text></Pressable>)}
 </View>;
 if(failed)return <View style={{flex:1,justifyContent:"center",padding:24,gap:16,backgroundColor:theme.background}}><Text accessibilityRole="alert" style={{color:theme.ink,fontSize:17}}>{w.unavailable}</Text><Pressable accessibilityRole="button" onPress={()=>setRetry(v=>v+1)}><Text style={{color:theme.brand,padding:12}}>{w.retry}</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>router.replace(customerTabPaths["customer-explore"])}><Text style={{color:theme.brand,padding:12}}>{w.continue}</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>void authClient.signOut().then(r=>{if(r.error)setFailed(true);}).catch(()=>setFailed(true))}><Text style={{color:theme.brand,padding:12}}>{c.logout}</Text></Pressable></View>;
 return <View style={{flex:1,justifyContent:"center"}}><ActivityIndicator color={theme.brand} size="large"/></View>;
}
