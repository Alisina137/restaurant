import {WaiterGate} from "../src/waiter-gate";
import {useRef,useState} from "react";
import {KeyboardAvoidingView,Platform,ScrollView,StyleSheet,Text,TextInput,Pressable,View,ActivityIndicator} from "react-native";
import {router} from "expo-router";
import {direction} from "@dineflow/shared";
import {floorRequest} from "../src/floor-api";
import {authClient} from "../src/auth-client";
import {useLocale} from "../src/locale";
import {theme} from "../src/theme";

export default function ActivateAccount(){return <WaiterGate activation><ActivateAccountContent/></WaiterGate>;}
function ActivateAccountContent(){
 const {locale}=useLocale(),rtl=direction(locale)==="rtl";
 const [username,setUsername]=useState(""),[current,setCurrent]=useState(""),
  [next,setNext]=useState(""),[repeat,setRepeat]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const lock=useRef(false);
 const words=(en:string,fa:string,ps:string)=>locale==="en"?en:locale==="ps-AF"?ps:fa;
 async function activate(){
  if(lock.current)return;
  if(!/^[a-z][a-z0-9_]{2,29}$/.test(username.trim().toLowerCase())||
   next.length<12||next.length>128||next!==repeat||current===next){
   setError(words("Choose a new username and a different strong password.",
    "نام کاربری جدید و رمز قوی متفاوت انتخاب کنید.",
    "نوی نوم او جلا قوي پټنوم غوره کړئ."));return;
  }
  lock.current=true;setBusy(true);setError("");
  try{
   await floorRequest("/api/restaurant-access/activate",{method:"POST",body:{
     username:username.trim().toLowerCase(),currentPassword:current,newPassword:next}});
   setCurrent("");setNext("");setRepeat("");
   await authClient.signOut().catch(()=>{});
   router.replace("/sign-in");
  }catch{
   setError(words("Activation unsuccessful. Check your temporary password or choose another username.",
    "فعال‌سازی ناموفق بود. رمز موقت یا نام کاربری جدید را بررسی کنید.",
    "فعالول ناکام شول. لنډمهالی پټنوم یا نوی نوم وګورئ."));
  }finally{lock.current=false;setBusy(false);}
 }
 return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS==="ios"?"padding":undefined}>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.root}>
   <View style={styles.hero}><Text style={styles.brand}>DineFlow</Text>
    <Text style={styles.title}>{words("Secure your new account",
     "حساب جدید خود را امن سازید","خپل نوی حساب خوندي کړئ")}</Text>
    <Text style={styles.info}>{words(
     "Before accessing restaurant data, you must replace BOTH temporary credentials.",
     "پیش از دسترسی به داده‌های رستورانت، نام کاربری و رمز موقت را تغییر دهید.",
     "د رستورانت معلوماتو ته تر لاسرسي مخکې لنډمهالی کارن نوم او پټنوم دواړه بدل کړئ.")}</Text>
   </View>
   <View style={styles.form}>
    <Text style={[styles.label,{textAlign:rtl?"right":"left"}]}>
     {words("New username","نام کاربری جدید","نوی کارن نوم")}</Text>
    <TextInput style={styles.input} value={username} onChangeText={setUsername}
     autoCapitalize="none" textAlign="left" autoComplete="off"
     accessibilityLabel="New username" maxLength={30}/>
    {([
     ["Temporary password",current,setCurrent],
     ["New password",next,setNext],
     ["Confirm new password",repeat,setRepeat]
    ] as const).map(([label,value,change],index)=><View key={label}>
      <Text style={[styles.label,{textAlign:rtl?"right":"left"}]}>
       {index===0?words("Temporary password","رمز موقت","لنډمهالی پټنوم"):
        index===1?words("New password","رمز جدید","نوی پټنوم"):
        words("Confirm new password","تأیید رمز جدید","نوی پټنوم تایید")}</Text>
      <TextInput style={styles.input} value={value} onChangeText={change}
       secureTextEntry autoComplete={index===0?"current-password":"new-password"}
       accessibilityLabel={label} maxLength={128}/>
     </View>)}
    {error?<Text accessibilityRole="alert" style={styles.error}>{error}</Text>:null}
    <Pressable accessibilityRole="button" style={[styles.action,busy&&styles.disabled]}
     disabled={busy} onPress={()=>void activate()}>
     {busy?<ActivityIndicator color="#fff"/>:
      <Text style={styles.actionText}>{words("Activate account","فعال‌سازی حساب","حساب فعال کړئ")}</Text>}
    </Pressable>
    <Pressable accessibilityRole="button" style={styles.secondary}
      onPress={()=>void authClient.signOut().finally(()=>router.replace("/sign-in"))}>
      <Text style={styles.secondaryText}>{words("Switch account","تغییر حساب","بل حساب")}</Text>
    </Pressable>
   </View>
  </ScrollView>
 </KeyboardAvoidingView>;
}
const styles=StyleSheet.create({
 flex:{flex:1,backgroundColor:theme.background},
 root:{flexGrow:1,backgroundColor:theme.background},
 hero:{backgroundColor:theme.brand,paddingHorizontal:25,paddingTop:85,paddingBottom:40},
 brand:{fontSize:18,fontWeight:"800",color:"#fff"},
 title:{fontSize:27,fontWeight:"800",color:"#fff",marginTop:18},
 info:{fontSize:14,lineHeight:23,color:"#e6f4ec",marginTop:13},
 form:{padding:24,gap:10},
 label:{color:theme.ink,fontSize:14,fontWeight:"700",marginBottom:6,marginTop:6},
 input:{height:52,borderWidth:1,borderColor:theme.border,borderRadius:12,
  paddingHorizontal:13,color:theme.ink,backgroundColor:"#fff",textAlign:"left"},
 error:{color:theme.danger,fontSize:13},
 action:{backgroundColor:theme.brand,borderRadius:12,minHeight:52,
  alignItems:"center",justifyContent:"center",marginTop:14},
 actionText:{color:"#fff",fontSize:16,fontWeight:"800"},
 disabled:{opacity:.6},
 secondary:{paddingVertical:18,alignItems:"center"},
 secondaryText:{color:theme.muted,fontSize:13,fontWeight:"700"}
});
