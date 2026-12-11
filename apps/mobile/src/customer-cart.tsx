import {useEffect,useRef,useState} from "react";
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {router} from "expo-router";
import * as SecureStore from "expo-secure-store";
import {addCartEntry,cartCopy,cartKey,makeCartEntry,menuName,menuPrice,readCart,selectCartOption,type CustomerCartEntry,type CustomerCartQuote,type Locale,type PublicMenuItem} from "@dineflow/shared";
import {floorRequest,FloorRequestError} from "./floor-api";
import {theme} from "./theme";

// One restaurant per key. Split storage into small chunks to stay within native value limits.
// An interrupted save is rejected rather than loading a partial cart.
const CHUNK=450,MAX_CHUNKS=200;
const pendingWrites=new Map<string,Promise<void>>();
export function useCustomerCart(slug:string){
 const key="dineflow-cart-v1."+slug;
 const [entries,setEntries]=useState<CustomerCartEntry[]>([]),[loadedKey,setLoadedKey]=useState(""),[storageError,setStorageError]=useState(false);
 const ready=loadedKey===key;
 useEffect(()=>{let alive=true;void (async()=>{try{
  await pendingWrites.get(key)?.catch(()=>{});
  const meta=await SecureStore.getItemAsync(key+".meta");let cart:CustomerCartEntry[]=[];
  if(meta){const n=Number(meta);if(!Number.isInteger(n)||n<0||n>MAX_CHUNKS)throw Error("Invalid cart");const chunks=await Promise.all(Array.from({length:n},(_,i)=>SecureStore.getItemAsync(key+"."+i)));if(chunks.some(x=>x===null))throw Error("Incomplete cart");cart=readCart(chunks.join(""));}
  if(alive){setEntries(cart);setStorageError(false);}
 }catch{if(alive){setEntries([]);setStorageError(true);}}finally{if(alive)setLoadedKey(key);}})();return()=>{alive=false;};},[key]);
 function change(next:CustomerCartEntry[]){if(!ready)return;setEntries(next);const task=(pendingWrites.get(key)??Promise.resolve()).catch(()=>{}).then(async()=>{
  const raw=Array.from(JSON.stringify(next)),chunks:string[]=[];for(let i=0;i<raw.length;i+=CHUNK)chunks.push(raw.slice(i,i+CHUNK).join(""));if(chunks.length>MAX_CHUNKS)throw Error("Cart too large");
  const old=Number(await SecureStore.getItemAsync(key+".meta")??0);
  await SecureStore.deleteItemAsync(key+".meta");
  for(let i=0;i<chunks.length;i++)await SecureStore.setItemAsync(key+"."+i,chunks[i]!);
  for(let i=chunks.length;i<Math.min(old,MAX_CHUNKS);i++)await SecureStore.deleteItemAsync(key+"."+i);
  await SecureStore.setItemAsync(key+".meta",String(chunks.length));setStorageError(false);
 }).catch(()=>{setStorageError(true);});pendingWrites.set(key,task);void task.finally(()=>{if(pendingWrites.get(key)===task)pendingWrites.delete(key);});}
 return {entries:ready?entries:[],ready,storageError,change};
}
function Button({label,action,disabled=false}:{label:string;action:()=>void;disabled?:boolean}){return <Pressable accessibilityRole="button" disabled={disabled} style={[s.button,disabled&&{opacity:.5}]} onPress={action}><Text style={s.buttonText}>{label}</Text></Pressable>;}
export function DishCartForm({item,locale,entries,onChange,onCart}:{item:PublicMenuItem;locale:Locale;entries:CustomerCartEntry[];onChange:(next:CustomerCartEntry[])=>void;onCart:()=>void}){
 const c=cartCopy(locale),[selected,setSelected]=useState<Record<string,string[]>>({}),[quantity,setQuantity]=useState(1),[note,setNote]=useState(""),[error,setError]=useState(false);
 const entry=makeCartEntry(item,selected,quantity,note);
 return <View style={s.panel}>{item.groups.map(g=><View key={g.id} style={{gap:8}}><Text style={s.heading}>{menuName(g,locale)} ({g.minSelections}–{g.maxSelections})</Text>{g.options.map(o=><Pressable accessibilityRole="checkbox" accessibilityState={{checked:(selected[g.id]??[]).includes(o.id)}} key={o.id} style={s.choice} onPress={()=>setSelected(v=>selectCartOption(v,g,o.id))}><Text style={s.text}>{(selected[g.id]??[]).includes(o.id)?"✓":"○"} {menuName(o,locale)} · {menuPrice(o.deltaMinor,locale)}</Text></Pressable>)}</View>)}
 <Text style={s.heading}>{c.quantity}</Text><View style={s.row}><Button label="−" disabled={quantity<=1} action={()=>setQuantity(v=>v-1)}/><Text style={s.heading}>{quantity}</Text><Button label="+" disabled={quantity>=99} action={()=>setQuantity(v=>v+1)}/></View>
 <TextInput accessibilityLabel={c.note} placeholder={c.note} multiline maxLength={250} value={note} onChangeText={setNote} style={s.input}/>{error&&<Text accessibilityRole="alert" style={s.error}>{c.limit}</Text>}
 <Button disabled={!entry} label={c.add+(entry?" · "+menuPrice(entry.unitMinor*quantity,locale):"")} action={()=>{if(!entry)return;const next=addCartEntry(entries,entry);if(!next){setError(true);return;}onChange(next);onCart();}}/>{!entry&&!item.soldOut&&<Text style={s.text}>{c.required}</Text>}</View>;
}
export function CustomerCartPanel({slug,locale,entries,onChange,onBack,storageError}:{slug:string;locale:Locale;entries:CustomerCartEntry[];onChange:(next:CustomerCartEntry[])=>void;onBack:()=>void;storageError:boolean}){
 const c=cartCopy(locale),[quote,setQuote]=useState<CustomerCartQuote|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[login,setLogin]=useState(false);
 const seq=useRef(0),fingerprint=JSON.stringify(entries);
 useEffect(()=>{seq.current++;setQuote(null);setError("");setLogin(false);setBusy(false);return()=>{seq.current++;};},[slug,fingerprint]);
 async function check(review:boolean){if(!entries.length||busy)return;const n=++seq.current;setBusy(true);setError("");setLogin(false);setQuote(null);
 try{const result=await floorRequest<CustomerCartQuote>("/api/public/restaurants/"+encodeURIComponent(slug)+"/menu/cart/"+(review?"review":"quote"),{method:"POST",body:{lines:entries.map(e=>e.line)}});if(seq.current===n)setQuote(result);}
 catch(e){if(seq.current===n){if(e instanceof FloorRequestError&&[401,403].includes(e.status)){setLogin(true);setError(c.signIn);}else setError(e instanceof FloorRequestError&&[400,404,409].includes(e.status)?c.stale:c.error);}}finally{if(seq.current===n)setBusy(false);}
 }
 const subtotal=entries.reduce((n,e)=>n+e.unitMinor*e.line.quantity,0);
 return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.screen}><Button label={c.back} action={onBack}/><Text style={s.title}>{c.cart}</Text>{storageError&&<Text style={s.error}>{c.storage}</Text>}{!entries.length?<Text style={s.text}>{c.empty}</Text>:<>
 {entries.map((e,i)=><View key={cartKey(e)+i} style={s.card}><Text style={s.heading}>{menuName(e.name,locale)}</Text>{e.optionNames.map((o,j)=><Text key={j} style={s.text}>{menuName(o,locale)}</Text>)}{!!e.line.note&&<Text style={s.text}>{e.line.note}</Text>}<Text style={s.heading}>{menuPrice(quote?.lines[i]?.lineTotalMinor??e.unitMinor*e.line.quantity,locale)}</Text><View style={s.row}><Button label="−" disabled={e.line.quantity<=1} action={()=>onChange(entries.map((x,j)=>j===i?{...x,line:{...x.line,quantity:x.line.quantity-1}}:x))}/><Text style={s.text}>{c.quantity}: {e.line.quantity}</Text><Button label="+" disabled={e.line.quantity>=99} action={()=>onChange(entries.map((x,j)=>j===i?{...x,line:{...x.line,quantity:x.line.quantity+1}}:x))}/><Button label={c.remove} action={()=>onChange(entries.filter((_,j)=>j!==i))}/></View></View>)}
 <Text style={s.heading}>{quote?c.total:c.subtotal}: {menuPrice(quote?.subtotalMinor??subtotal,locale)}</Text>{quote&&<Text style={s.text}>{quote.checkoutReviewed?c.review:c.verified} · {new Date(quote.checkedAt).toLocaleTimeString()}</Text>}{error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}{login&&<Button label={c.account} action={()=>router.push("/customer-account")}/>}
 {busy&&<ActivityIndicator color={theme.brand}/>}<Button label={c.quote} disabled={busy} action={()=>void check(false)}/><Button label={c.review} disabled={busy} action={()=>void check(true)}/><Button label={c.clear} disabled={busy} action={()=>onChange([])}/>
 </>}<Text style={s.text}>{c.pending}</Text></ScrollView>;
}
const s=StyleSheet.create({screen:{padding:18,paddingTop:54,paddingBottom:32,gap:14,backgroundColor:theme.background},panel:{gap:12},card:{padding:14,borderWidth:1,borderColor:theme.border,borderRadius:14,backgroundColor:theme.surface,gap:8},title:{fontSize:26,fontWeight:"800",color:theme.ink},heading:{fontSize:16,fontWeight:"700",color:theme.ink},text:{fontSize:14,color:theme.ink},error:{color:theme.danger,fontSize:14},row:{flexDirection:"row",alignItems:"center",gap:10,flexWrap:"wrap"},choice:{minHeight:44,justifyContent:"center",padding:10,borderWidth:1,borderColor:theme.border,borderRadius:8},input:{minHeight:64,borderWidth:1,borderColor:theme.border,borderRadius:8,padding:10,color:theme.ink,backgroundColor:theme.surface},button:{backgroundColor:theme.brand,padding:12,borderRadius:10,minHeight:44,alignItems:"center",justifyContent:"center"},buttonText:{color:"#fff",fontWeight:"700"}});
