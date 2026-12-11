import {useCallback,useState} from "react";
import {AppState,Pressable,StyleSheet,Text,View} from "react-native";
import {useFocusEffect} from "expo-router";
import {orderTimeline,orderUpdateLabel,trackingCopy,type Locale,type OrderUpdate,type OrderUpdates,direction} from "@dineflow/shared";
import {floorRequest,FloorRequestError} from "./floor-api";
import {theme} from "./theme";
export function CustomerTracking({locale,selected,onSelect}:{locale:Locale;selected:string|null;onSelect:(id:string|null)=>void}){
 const c=trackingCopy(locale),[feed,setFeed]=useState<OrderUpdate[]>([]),[history,setHistory]=useState<OrderUpdate[]>([]),[failed,setFailed]=useState(false),[last,setLast]=useState<string|null>(null),[revision,setRevision]=useState(0);
 useFocusEffect(useCallback(()=>{
  let live=true,running=false;
  setFeed([]);setHistory([]);setLast(null);setFailed(false);
  async function refresh(){
   if(!live||running||AppState.currentState!=="active")return;running=true;
   try{const [f,h]=await Promise.all([floorRequest<OrderUpdates>("/api/customer/orders/updates"),selected?floorRequest<OrderUpdates>("/api/customer/orders/"+encodeURIComponent(selected)+"/tracking"):Promise.resolve({updates:[]})]);
    if(live){setFeed(f.updates);setHistory(orderTimeline(h.updates));setLast(new Date().toLocaleTimeString(locale));setFailed(false);}
   }catch(e){if(live){setFailed(true);if(e instanceof FloorRequestError&&[401,403,404].includes(e.status)){setFeed([]);setHistory([]);setLast(null);}}}finally{running=false;}
  }
  void refresh();const timer=setInterval(()=>void refresh(),30000);const sub=AppState.addEventListener("change",state=>{if(state==="active")void refresh();});
  return()=>{live=false;clearInterval(timer);sub.remove();};
 },[selected,revision,locale]));
 const txt=(v:string,heading=false)=><Text style={[heading?s.heading:s.text,{textAlign:direction(locale)==="rtl"?"right":"left"}]}>{v}</Text>;
 const line=(e:OrderUpdate)=>e.restaurantName+" — "+orderUpdateLabel(e,locale)+" · "+new Date(e.createdAt).toLocaleString(locale);
 const btn=(label:string,fn:()=>void)=><Pressable accessibilityRole="button" style={s.button} onPress={fn}>{txt(label)}</Pressable>;
 return <View style={s.card}>{txt(c.updates,true)}{txt(c.latest)}{txt(c.notice)}{btn(c.refresh,()=>setRevision(x=>x+1))}{failed?txt(c.stale):!last?txt(c.loading):!feed.length?txt(c.empty):null}{last&&txt(c.sync+": "+last)}
 {feed.map(e=><View key={e.id}>{btn(line(e),()=>onSelect(e.orderId))}</View>)}
 {selected&&<View style={s.card}>{txt(c.timeline,true)}{txt(selected)}{history.map(e=><View key={e.id}>{txt(line(e))}</View>)}{btn(c.close,()=>onSelect(null))}</View>}</View>;
}
const s=StyleSheet.create({card:{padding:14,borderWidth:1,borderColor:theme.border,borderRadius:12,gap:8,backgroundColor:theme.surface},heading:{fontSize:18,fontWeight:"800",color:theme.ink},text:{fontSize:14,color:theme.ink},button:{padding:10,minHeight:44,borderWidth:1,borderColor:theme.border,borderRadius:8,justifyContent:"center"}});
