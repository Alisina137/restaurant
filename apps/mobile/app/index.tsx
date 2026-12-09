import {useEffect} from "react";
import {ActivityIndicator,View} from "react-native";
import {router} from "expo-router";
import {authClient} from "../src/auth-client";
import {floorRequest} from "../src/floor-api";
import {theme} from "../src/theme";

export default function Index(){
 const {data,isPending}=authClient.useSession();
 useEffect(()=>{
  if(isPending)return;
  if(!data){router.replace("/sign-in");return;}
  let cancelled=false;
  void floorRequest<{needsActivation?:boolean;role:string}>("/api/context")
   .then(async(ctx)=>{
    if(cancelled)return;
    if(ctx.role!=="waiter"){
     await authClient.signOut();if(!cancelled)router.replace("/sign-in");return;
    }
    router.replace(ctx.needsActivation?"/activate-account":"/(main)/home");
   })
   .catch(()=>{if(!cancelled)router.replace("/sign-in");});
  return()=>{cancelled=true;};
 },[data,isPending]);
 return <View style={{flex:1,justifyContent:"center"}}>
  <ActivityIndicator color={theme.brand} size="large"/>
 </View>;
}
