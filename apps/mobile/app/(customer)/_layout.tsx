import {Tabs} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {customerWorkspaceCopy} from "@dineflow/shared";
import {useLocale} from "../../src/locale";
import {theme} from "../../src/theme";
import type {ColorValue} from "react-native";
export default function CustomerLayout(){
 const {locale}=useLocale(),c=customerWorkspaceCopy(locale),insets=useSafeAreaInsets();
 const icon=(name:React.ComponentProps<typeof Ionicons>["name"],outline:React.ComponentProps<typeof Ionicons>["name"])=>({color,size,focused}:{color:ColorValue;size:number;focused:boolean})=><Ionicons name={focused?name:outline} size={Math.min(size,23)} color={color}/>;
 return <Tabs initialRouteName="customer-explore" backBehavior="history" screenOptions={{
 headerShown:true,headerStyle:{backgroundColor:theme.surface},headerTintColor:theme.ink,headerTitleStyle:{fontWeight:"800"},headerShadowVisible:false,
 tabBarHideOnKeyboard:true,tabBarActiveTintColor:theme.brand,tabBarInactiveTintColor:theme.muted,
 tabBarStyle:{height:61+Math.max(insets.bottom,7),paddingTop:7,paddingBottom:Math.max(insets.bottom,7),borderTopColor:theme.border,backgroundColor:theme.surface,elevation:7},
 tabBarLabelStyle:{fontSize:10,fontWeight:"700"},tabBarItemStyle:{minHeight:48}
 }}>
 <Tabs.Screen name="customer-explore" options={{title:c.explore,headerTitle:"DineFlow",tabBarIcon:icon("compass","compass-outline")}}/>
 <Tabs.Screen name="customer-my-orders" options={{title:c.orders,tabBarIcon:icon("receipt","receipt-outline")}}/>
 <Tabs.Screen name="customer-bookings" options={{title:c.bookings,tabBarIcon:icon("calendar","calendar-outline")}}/>
 <Tabs.Screen name="customer-favorites" options={{title:c.favorites,tabBarIcon:icon("heart","heart-outline")}}/>
 <Tabs.Screen name="customer-profile" options={{title:c.account,tabBarIcon:icon("person-circle","person-circle-outline")}}/>
 </Tabs>;
}
