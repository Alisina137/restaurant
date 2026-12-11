import {useEffect} from "react";
import {ActivityIndicator,View,Text,Pressable} from "react-native";
import {router} from "expo-router";
import {authClient} from "../src/auth-client";
import {floorRequest} from "../src/floor-api";
import {theme} from "../src/theme";
import {customerCopy} from "@dineflow/shared";
import {useLocale} from "../src/locale";

export default function Index(){
 const {data,isPending}=authClient.useSession();
 const {locale,changeLocale}=useLocale(),c=customerCopy(locale);
 useEffect(()=>{
  if(isPending)return;
  if(!data)return;
  let cancelled=false;
  void floorRequest("/api/customer/me").then(()=>{if(!cancelled)router.replace("/customer-account");}).catch(()=>floorRequest<{needsActivation?:boolean;role:string}>("/api/context")
   .then(async(ctx)=>{
    if(cancelled)return;
    if(ctx.role!=="waiter"){
     await authClient.signOut();if(!cancelled)router.replace("/sign-in");return;
    }
    router.replace(ctx.needsActivation?"/activate-account":"/(main)/home");
   })
   .catch(()=>{if(!cancelled)router.replace("/sign-in");}));
  return()=>{cancelled=true;};
 },[data,isPending]);
 if(!isPending&&!data)return <View style={{flex:1,justifyContent:"center",padding:24,gap:18,backgroundColor:theme.background}}>
  <Text style={{fontSize:34,fontWeight:"800",color:theme.brand}}>DineFlow</Text>
  <View style={{flexDirection:"row",gap:18}}>{(["fa-AF","ps-AF","en"] as const).map(l=><Pressable key={l} onPress={()=>changeLocale(l)}><Text style={{color:theme.brand,paddingVertical:12}}>{l==="en"?"English":l==="fa-AF"?"دری":"پښتو"}</Text></Pressable>)}</View>
  {([{label:c.customer,path:"/customer-account"},{label:c.waiter,path:"/sign-in"}] as const).map(item=><Pressable accessibilityRole="button" key={item.path} onPress={()=>router.push(item.path)} style={{minHeight:70,padding:18,backgroundColor:theme.surface,borderWidth:1,borderColor:theme.border,borderRadius:16,justifyContent:"center"}}><Text style={{fontSize:20,fontWeight:"700",color:theme.ink}}>{item.label}</Text></Pressable>)}
 </View>;
 return <View style={{flex:1,justifyContent:"center"}}>
  <ActivityIndicator color={theme.brand} size="large"/>
 </View>;
}
