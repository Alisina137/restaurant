import {useEffect,useRef,useState} from "react";
import {ActivityIndicator,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {router} from "expo-router";
import {customerCopy,directoryCopy,onlineOrderCopy,reservationCopy,reputationCopy,direction} from "@dineflow/shared";
import {authClient} from "../src/auth-client";
import {floorRequest,FloorRequestError} from "../src/floor-api";
import {useLocale} from "../src/locale";
import {theme} from "../src/theme";

type Customer={role:"customer";user:{id:string;name:string;email:string}};
export default function CustomerAccount(){
 const {locale,changeLocale}=useLocale(),c=customerCopy(locale),rtl=direction(locale)==="rtl";
 const [mode,setMode]=useState<"login"|"register">("login");
 const [name,setName]=useState(""),[username,setUsername]=useState(""),[email,setEmail]=useState("");
 const [password,setPassword]=useState(""),[repeat,setRepeat]=useState(""),[visible,setVisible]=useState(false);
 const [person,setPerson]=useState<Customer|null>(null),[checking,setChecking]=useState(true);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const lock=useRef(false);
 useEffect(()=>{let active=true;void floorRequest<Customer>("/api/customer/me")
 .then(value=>{if(active)setPerson(value);}).catch(()=>{}).finally(()=>{if(active)setChecking(false);});
 return()=>{active=false;};},[]);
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
   catch(e){await authClient.signOut();setError(e instanceof FloorRequestError&&e.status===403?c.denied:c.error);}
  }catch{setError(c.error);}finally{lock.current=false;setBusy(false);}
 }
 async function resend(){
  if(lock.current||!email.includes("@"))return;
  lock.current=true;setBusy(true);setError("");
  try{const result=await authClient.sendVerificationEmail({email:email.trim().toLowerCase(),callbackURL:"https://dineflow-web.onrender.com/customer"});
   if(result.error)throw new Error("VERIFY_FAILED");setNotice(c.verify);
  }catch{setError(c.error);}finally{lock.current=false;setBusy(false);}
 }
 async function leave(){try{await authClient.signOut();setPerson(null);router.replace("/");}catch{setError(c.error);}}
 const field=(label:string,value:string,change:(v:string)=>void,secret=false,mail=false)=><View>
  <Text style={[styles.label,{textAlign:rtl?"right":"left"}]}>{label}</Text>
  <TextInput accessibilityLabel={label} style={styles.input} value={value} onChangeText={change}
   autoCapitalize="none" autoCorrect={false} secureTextEntry={secret&&!visible} keyboardType={mail?"email-address":"default"} maxLength={secret?128:254}/>
 </View>;
 return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS==="ios"?"padding":undefined}>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
   <Text style={styles.brand}>DineFlow</Text><Pressable onPress={()=>router.push("/restaurants")}><Text style={styles.link}>{directoryCopy(locale).title}</Text></Pressable>
   <View style={{flexDirection:rtl?"row-reverse":"row",gap:12}}>{(["fa-AF","ps-AF","en"] as const).map(l=><Pressable key={l} accessibilityRole="button" onPress={()=>changeLocale(l)}><Text style={styles.link}>{l==="en"?"English":l==="fa-AF"?"دری":"پښتو"}</Text></Pressable>)}</View>
   <Text style={[styles.title,{textAlign:rtl?"right":"left"}]}>{person?c.welcome:c.title}</Text>
   {checking?<ActivityIndicator color={theme.brand}/>:person?<><Pressable onPress={()=>router.push("/customer-orders")}><Text style={styles.link}>{onlineOrderCopy(locale).mine}</Text></Pressable><Pressable onPress={()=>router.push("/customer-reservations")}><Text style={styles.link}>{reservationCopy(locale).mine}</Text></Pressable><Pressable onPress={()=>router.push("/customer-reputation")}><Text style={styles.link}>{reputationCopy(locale).favorites}</Text></Pressable><Text style={styles.label}>{person.user.name}</Text><Text style={styles.label}>{person.user.email}</Text><Pressable style={styles.button} onPress={()=>void leave()}><Text style={styles.buttonText}>{c.logout}</Text></Pressable></>:<>
    {mode==="register"&&<>{field(c.name,name,setName)}{field(c.username,username,setUsername)}</>}
    {field(c.email,email,setEmail,false,true)}{field(c.password,password,setPassword,true)}
    {mode==="register"&&field(c.confirm,repeat,setRepeat,true)}
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:visible}} onPress={()=>setVisible(v=>!v)}><Text style={styles.link}>{visible?"●":"○"} {locale==="en"?"Show password":locale==="fa-AF"?"نمایش رمز عبور":"پټنوم ښکاره کړئ"}</Text></Pressable>
    {notice?<Text accessibilityRole="alert" style={styles.link}>{notice}</Text>:null}
    <Pressable accessibilityRole="button" disabled={busy} style={[styles.button,busy&&{opacity:.6}]} onPress={()=>void submit()}>{busy?<ActivityIndicator color="#fff"/>:<Text style={styles.buttonText}>{mode==="register"?c.register:c.login}</Text>}</Pressable>
    <Pressable disabled={busy} onPress={()=>{setMode(mode==="login"?"register":"login");setError("");setNotice("");setPassword("");setRepeat("");}}><Text style={styles.link}>{mode==="login"?c.register:c.login}</Text></Pressable>
    {mode==="login"&&<><Pressable disabled={busy} onPress={()=>void resend()}><Text style={styles.link}>{c.resend}</Text></Pressable><Pressable onPress={()=>router.push("/forgot-password")}><Text style={styles.link}>{c.forgot}</Text></Pressable></>}
    <Pressable onPress={()=>router.replace("/sign-in")}><Text style={styles.link}>{c.waiter}</Text></Pressable>
   </>}
   {error?<Text accessibilityRole="alert" style={{color:theme.danger}}>{error}</Text>:null}
  </ScrollView>
 </KeyboardAvoidingView>;
}
const styles=StyleSheet.create({root:{flex:1,backgroundColor:theme.background},content:{padding:24,paddingTop:64,gap:16},brand:{fontSize:24,fontWeight:"800",color:theme.brand},title:{fontSize:26,fontWeight:"800",color:theme.ink},label:{fontSize:14,color:theme.ink,fontWeight:"600",marginBottom:6},input:{height:50,borderWidth:1,borderColor:theme.border,borderRadius:12,paddingHorizontal:14,backgroundColor:"#fff",color:theme.ink},button:{minHeight:50,borderRadius:12,backgroundColor:theme.brand,justifyContent:"center",alignItems:"center"},buttonText:{color:"#fff",fontWeight:"800"},link:{color:theme.brand,fontWeight:"700",paddingVertical:8}});
