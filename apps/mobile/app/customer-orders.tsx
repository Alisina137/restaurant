import {useEffect,useRef,useState} from "react";
import {ActivityIndicator,Alert,Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {Redirect,router} from "expo-router";
import {customerTabPaths,customerWorkspaceCopy,customerCopy} from "@dineflow/shared";
import {onlineOrderCopy,fulfillmentCopy,menuName,menuPrice,direction,type OnlineOrderPage,type OnlineOrder} from "@dineflow/shared";
import {floorRequest,FloorRequestError} from "../src/floor-api";
import {useLocale} from "../src/locale";
import {theme} from "../src/theme";
import {CustomerTracking} from "../src/customer-tracking";
import {trackingCopy} from "@dineflow/shared";
export default function CustomerOrders(){return <Redirect href={customerTabPaths["customer-my-orders"]}/>;}
export function CustomerOrderHistory({embedded=false}:{embedded?:boolean}){
 const {locale}=useLocale(),c=onlineOrderCopy(locale),fc=fulfillmentCopy(locale),rtl=direction(locale)==="rtl";
 const w=customerWorkspaceCopy(locale),a=customerCopy(locale),seq=useRef(0),lock=useRef(false);
 const [selected,setSelected]=useState<string|null>(null),tc=trackingCopy(locale);
 const [orders,setOrders]=useState<OnlineOrder[]>([]),[next,setNext]=useState<number|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(false),[login,setLogin]=useState(false);
 async function load(offset=0){const n=++seq.current;setBusy(true);setError(false);try{const result=await floorRequest<OnlineOrderPage>("/api/customer/orders?offset="+offset);if(seq.current!==n)return;setOrders(old=>offset?[...old,...result.orders.filter(r=>!old.some(x=>x.id===r.id))]:result.orders);setNext(result.nextOffset);setLogin(false);}catch(e){if(seq.current!==n)return;setError(true);const denied=e instanceof FloorRequestError&&[401,403].includes(e.status);setLogin(denied);if(denied){setOrders([]);setNext(null);setSelected(null);}}finally{if(seq.current===n)setBusy(false);}}
 useEffect(()=>{void load();return()=>{seq.current++;};},[]);
 async function cancel(order:OnlineOrder){if(busy||lock.current)return;lock.current=true;setBusy(true);try{await floorRequest("/api/customer/orders/"+encodeURIComponent(order.id)+"/cancel",{method:"POST",body:{version:order.version}});await load();}catch{setError(true);setBusy(false);}finally{lock.current=false;}}
 const btn=(label:string,onPress:()=>void,disabled=false)=><Pressable accessibilityRole="button" style={[s.button,disabled&&{opacity:.5}]} disabled={disabled} onPress={onPress}><Text style={s.white}>{label}</Text></Pressable>;
 const txt=(value:string,large=false)=><Text style={[large?s.heading:s.text,{textAlign:rtl?"right":"left"}]}>{value}</Text>;
 return <ScrollView contentContainerStyle={[s.screen,embedded&&{paddingTop:16,paddingBottom:16}]}>{!embedded&&btn(c.done,()=>router.back())}{txt(c.mine,true)}{txt(c.pending)}{txt(w.updates)}<CustomerTracking locale={locale} selected={selected} onSelect={setSelected}/>{btn(c.refresh,()=>void load(),busy)}{busy&&<ActivityIndicator color={theme.brand}/>}
 {error&&<>{txt(c.error)}{login&&btn(a.login,()=>router.push("/customer-account"))}</>}{!busy&&!error&&!orders.length&&txt(c.empty)}
 {orders.map(order=><View key={order.id} style={s.card}>{txt(order.restaurantName,true)}{txt(order.id)}{txt(new Date(order.createdAt).toLocaleString())}{txt(c[order.status],true)}{btn(tc.track,()=>setSelected(order.id))}{order.lines.map((line,i)=><View key={i}>{txt(line.quantity+" × "+menuName({nameFa:line.itemNameFa,namePs:line.itemNamePs,nameEn:line.itemNameEn},locale)+" · "+menuPrice(line.lineTotalMinor,locale))}{line.modifierSnapshot.map(g=><Text key={g.groupId} style={s.text}>{g.options.map(o=>menuName(o,locale)).join(", ")}</Text>)}{!!line.note&&txt(line.note)}</View>)}{txt(fc[order.fulfillmentMethod])}{order.status==="accepted"&&txt(fc[order.fulfillmentStatus],true)}{order.fulfillmentMethod!=="legacy"&&<>{txt(fc.phone+": "+(order.fulfillmentDetails.phone??""))}{order.fulfillmentMethod==="delivery"?txt((order.fulfillmentDetails.area??"")+" · "+(order.fulfillmentDetails.address??"")):txt((order.fulfillmentDetails.pickupAddress??"")+" · "+(order.fulfillmentDetails.pickupInstructions??""))}{txt(fc.fee+": "+menuPrice(order.deliveryFeeMinor,locale))}</>}{txt(fc.total+": "+menuPrice(order.totalMinor,locale),true)}{order.status==="submitted"&&btn(c.cancel,()=>Alert.alert(c.cancel,c.confirm,[{text:a.back,style:"cancel"},{text:c.cancel,style:"destructive",onPress:()=>void cancel(order)}]),busy)}</View>)}{next!==null&&btn(c.more,()=>void load(next),busy)}</ScrollView>;
}
const s=StyleSheet.create({screen:{padding:18,paddingTop:54,paddingBottom:32,gap:14,backgroundColor:theme.background},card:{padding:16,borderWidth:1,borderColor:theme.border,borderRadius:12,gap:8,backgroundColor:theme.surface},heading:{fontSize:19,fontWeight:"800",color:theme.ink},text:{fontSize:14,color:theme.ink},button:{padding:12,minHeight:44,backgroundColor:theme.brand,borderRadius:10,alignItems:"center",justifyContent:"center"},white:{color:"#fff",fontWeight:"700"}});
