import {useCallback,useRef,useState} from "react";
import {ActivityIndicator,Alert,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {router,useFocusEffect} from "expo-router";
import {customerAccess,customerTabPaths,customerWorkspaceCopy} from "@dineflow/shared";
import {webCallback} from "../src/auth-copy";
import {customerCopy,directoryCopy,onlineOrderCopy,reservationCopy,reputationCopy,direction} from "@dineflow/shared";
import {authClient} from "../src/auth-client";
import {floorRequest,FloorRequestError} from "../src/floor-api";
import {useLocale} from "../src/locale";
import {theme} from "../src/theme";

type Customer={role:"customer";user:{id:string;name:string;email:string}};
export default function CustomerAccount(){return <CustomerAccountScreen/>;}
export function CustomerAccountScreen({embedded=false}:{embedded?:boolean}){
 const {locale,changeLocale}=useLocale(),c=customerCopy(locale),rtl=direction(locale)==="rtl",w=customerWorkspaceCopy(locale);
 const {data,isPending}=authClient.useSession(),sessionId=data?.user.id??null;
 const [mode,setMode]=useState<"login"|"register">("login");
 const [name,setName]=useState(""),[username,setUsername]=useState(""),[email,setEmail]=useState("");
 const [password,setPassword]=useState(""),[repeat,setRepeat]=useState(""),[visible,setVisible]=useState(false);
 const [person,setPerson]=useState<Customer|null>(null),[checking,setChecking]=useState(true),[blocked,setBlocked]=useState<"denied"|"unavailable"|null>(null),[retry,setRetry]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const lock=useRef(false);
 useFocusEffect(useCallback(()=>{let active=true;setPerson(null);setBlocked(null);setChecking(true);
 if(isPending)return;
 if(!sessionId){setChecking(false);return;}
 void floorRequest<Customer>("/api/customer/me").then(value=>{if(active){if(customerAccess(sessionId,value)==="customer")setPerson(value);else setBlocked("denied");}}).catch(e=>{if(active){const state=customerAccess(sessionId,undefined,e instanceof FloorRequestError?e.status:undefined);if(state==="denied"||state==="unavailable")setBlocked(state);}}).finally(()=>{if(active)setChecking(false);});
 return()=>{active=false;};},[sessionId,isPending,retry]));
 async function submit(){
  if(lock.current)return;
  setError("");setNotice("");
  if(mode==="register"&&(password.length<12||password.length>128||password!==repeat)){setError(c.passwordRule);return;}
  lock.current=true;setBusy(true);
  try{
   if(mode==="register"){
    await floorRequest("/api/customer/register",{method:"POST",body:{name,email,username,password}});
    setPassword("");setRepeat("");setMode("login");setNotice(c.verify);return;
   }
   const result=await authClient.signIn.email({email:email.trim().toLowerCase(),password});
   if(result.error){setError(result.error.code==="EMAIL_NOT_VERIFIED"?c.verify:c.error);return;}
   try{setPerson(await floorRequest<Customer>("/api/customer/me"));setPassword("");}
   catch(e){if(e instanceof FloorRequestError&&e.status===403){setBlocked("denied");setError(c.denied);}else{setBlocked("unavailable");setError(c.error);}}
  }catch{setError(c.error);}finally{lock.current=false;setBusy(false);}
 }
 async function resend(){
  if(lock.current||!email.includes("@"))return;
  lock.current=true;setBusy(true);setError("");
  try{const target=webCallback("/customer");if(!target)throw Error("CALLBACK_UNAVAILABLE");const result=await authClient.sendVerificationEmail({email:email.trim().toLowerCase(),callbackURL:target});
   if(result.error)throw new Error("VERIFY_FAILED");setNotice(c.verify);
  }catch{setError(c.error);}finally{lock.current=false;setBusy(false);}
 }
 async function leave(){if(lock.current)return;lock.current=true;setBusy(true);try{const result=await authClient.signOut();if(result.error)throw Error("SIGN_OUT_FAILED");setPerson(null);setPassword("");setRepeat("");setEmail("");setNotice("");setBlocked(null);router.replace(customerTabPaths["customer-explore"]);}catch{setError(c.error);}finally{lock.current=false;setBusy(false);}}
 const confirmLeave=()=>Alert.alert(c.logout,w.signOut,[{text:c.back,style:"cancel"},{text:c.logout,style:"destructive",onPress:()=>void leave()}]);
 const currentPerson=person&&person.user.id===sessionId?person:null;
 const field=(label:string,value:string,change:(v:string)=>void,secret=false,mail=false)=><View>
  <Text style={[styles.label,{textAlign:rtl?"right":"left"}]}>{label}</Text>
  <TextInput accessibilityLabel={label} style={styles.input} value={value} onChangeText={change}
   autoCapitalize="none" autoCorrect={false} secureTextEntry={secret&&!visible} keyboardType={mail?"email-address":"default"} maxLength={secret?128:254}/>
 </View>;
 return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS==="ios"?"padding":undefined}>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content,embedded&&{paddingTop:16,paddingBottom:24}]}>
   {!embedded&&<><Text style={styles.brand}>DineFlow</Text><Pressable accessibilityRole="button" onPress={()=>router.canGoBack()?router.back():router.navigate(customerTabPaths["customer-explore"])}><Text style={styles.link}>{w.back}</Text></Pressable></>}<Pressable onPress={()=>router.navigate(customerTabPaths["customer-explore"])}><Text style={styles.link}>{directoryCopy(locale).title}</Text></Pressable>
   <View style={{flexDirection:rtl?"row-reverse":"row",gap:12}}>{(["fa-AF","ps-AF","en"] as const).map(l=><Pressable key={l} accessibilityRole="button" onPress={()=>changeLocale(l)}><Text style={styles.link}>{l==="en"?"English":l==="fa-AF"?"دری":"پښتو"}</Text></Pressable>)}</View>
   <Text style={[styles.title,{textAlign:rtl?"right":"left"}]}>{currentPerson?c.welcome:c.title}</Text>
   {checking||isPending?<ActivityIndicator color={theme.brand}/>:currentPerson?<><View style={styles.profile}><Text style={styles.title}>{currentPerson.user.name}</Text><Text style={styles.label}>{currentPerson.user.email}</Text></View><Pressable onPress={()=>router.navigate(customerTabPaths["customer-my-orders"])}><Text style={styles.link}>{onlineOrderCopy(locale).mine}</Text></Pressable><Pressable onPress={()=>router.navigate(customerTabPaths["customer-bookings"])}><Text style={styles.link}>{reservationCopy(locale).mine}</Text></Pressable><Pressable onPress={()=>router.navigate(customerTabPaths["customer-favorites"])}><Text style={styles.link}>{reputationCopy(locale).favorites}</Text></Pressable><Pressable style={styles.button} disabled={busy} onPress={confirmLeave}><Text style={styles.buttonText}>{c.logout}</Text></Pressable></>:blocked?<><Text accessibilityRole="alert" style={styles.label}>{w[blocked]}</Text><Pressable onPress={()=>setRetry(v=>v+1)}><Text style={styles.link}>{w.retry}</Text></Pressable><Pressable onPress={()=>router.replace("/")}><Text style={styles.link}>{w.home}</Text></Pressable>{sessionId&&<Pressable disabled={busy} onPress={confirmLeave}><Text style={styles.link}>{c.logout}</Text></Pressable>}</>:<>
    {mode==="register"&&<>{field(c.name,name,setName)}{field(c.username,username,setUsername)}</>}
    {field(c.email,email,setEmail,false,true)}{field(c.password,password,setPassword,true)}
    {mode==="register"&&field(c.confirm,repeat,setRepeat,true)}
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:visible}} onPress={()=>setVisible(v=>!v)}><Text style={styles.link}>{visible?"●":"○"} {locale==="en"?"Show password":locale==="fa-AF"?"نمایش رمز عبور":"پټنوم ښکاره کړئ"}</Text></Pressable>
    {notice?<Text accessibilityRole="alert" style={styles.link}>{notice}</Text>:null}
    <Pressable accessibilityRole="button" disabled={busy} style={[styles.button,busy&&{opacity:.6}]} onPress={()=>void submit()}>{busy?<ActivityIndicator color="#fff"/>:<Text style={styles.buttonText}>{mode==="register"?c.register:c.login}</Text>}</Pressable>
    <Pressable disabled={busy} onPress={()=>{setMode(mode==="login"?"register":"login");setError("");setNotice("");setPassword("");setRepeat("");}}><Text style={styles.link}>{mode==="login"?c.register:c.login}</Text></Pressable>
    {mode==="login"&&<><Pressable disabled={busy} onPress={()=>void resend()}><Text style={styles.link}>{c.resend}</Text></Pressable><Pressable onPress={()=>router.push({pathname:"/forgot-password",params:{audience:"customer"}})}><Text style={styles.link}>{c.forgot}</Text></Pressable></>}
    <Pressable onPress={()=>router.replace("/")}><Text style={styles.link}>{w.home}</Text></Pressable>
   </>}
   {error?<Text accessibilityRole="alert" style={{color:theme.danger}}>{error}</Text>:null}
  </ScrollView>
 </KeyboardAvoidingView>;
}
const styles=StyleSheet.create({profile:{padding:16,backgroundColor:theme.surface,borderColor:theme.border,borderWidth:1,borderRadius:14,gap:8},root:{flex:1,backgroundColor:theme.background},content:{padding:24,paddingTop:64,gap:16},brand:{fontSize:24,fontWeight:"800",color:theme.brand},title:{fontSize:26,fontWeight:"800",color:theme.ink},label:{fontSize:14,color:theme.ink,fontWeight:"600",marginBottom:6},input:{height:50,borderWidth:1,borderColor:theme.border,borderRadius:12,paddingHorizontal:14,backgroundColor:"#fff",color:theme.ink},button:{minHeight:50,borderRadius:12,backgroundColor:theme.brand,justifyContent:"center",alignItems:"center"},buttonText:{color:"#fff",fontWeight:"800"},link:{color:theme.brand,fontWeight:"700",paddingVertical:8}});
