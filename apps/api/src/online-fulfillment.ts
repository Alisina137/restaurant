import {createHash} from "node:crypto";
import {fail,isRecord,field,int} from "./menu-helpers";
import {validFulfillmentInput,type FulfillmentInput,type FulfillmentSettings,type FulfillmentQuote} from "@dineflow/shared";
export function parseFulfillment(value:unknown):FulfillmentInput{
 if(!isRecord(value)||Object.keys(value).some(k=>!["method","phone","area","address"].includes(k))||(value.method!=="pickup"&&value.method!=="delivery"))fail(400,"INVALID_FULFILLMENT","Choose pickup or delivery.");
 const result:FulfillmentInput={method:value.method,phone:field(value.phone,16,"Phone",7).trim(),area:field(value.area??"",80,"Area").trim(),address:field(value.address??"",400,"Address").trim()};
 if(!validFulfillmentInput(result)||result.method==="pickup"&&(result.area||result.address))fail(400,"INVALID_FULFILLMENT","Check phone and delivery address.");
 return result;
}
export function fulfillmentHash(input:FulfillmentInput){return createHash("sha256").update(JSON.stringify(input)).digest("hex");}
export function calculateFulfillment(settings:FulfillmentSettings&{address:string},input:FulfillmentInput,subtotal:number):FulfillmentQuote{
 if(input.method==="pickup"&&!settings.pickupEnabled||input.method==="delivery"&&!settings.deliveryEnabled)fail(409,"METHOD_DISABLED","Fulfillment method unavailable.");
 if(input.method==="delivery"&&(!settings.deliveryAreas.includes(input.area)||subtotal<settings.deliveryMinimumMinor))fail(409,"DELIVERY_UNAVAILABLE","Area or minimum subtotal not supported.");
 const feeMinor=input.method==="delivery"?settings.deliveryFeeMinor:0,totalMinor=subtotal+feeMinor;
 if(!Number.isSafeInteger(totalMinor)||totalMinor<0||totalMinor>2_000_000_000)fail(400,"AMOUNT_TOO_LARGE","Order total exceeds supported amount.");
 return {method:input.method,feeMinor,totalMinor,details:{...input,pickupAddress:input.method==="pickup"?settings.address:"",pickupInstructions:input.method==="pickup"?settings.pickupInstructions:""}};
}
export function parseFulfillmentSettings(body:Record<string,unknown>){
 const keys=["pickupEnabled","deliveryEnabled","deliveryFeeMinor","deliveryMinimumMinor","deliveryAreas","pickupInstructions","fulfillmentVersion"];
 if(Object.keys(body).length!==keys.length||Object.keys(body).some(k=>!keys.includes(k))||typeof body.pickupEnabled!=="boolean"||typeof body.deliveryEnabled!=="boolean"||!Array.isArray(body.deliveryAreas)||body.deliveryAreas.length>40)fail(400,"INVALID_SETTINGS","Check fulfillment settings.");
 const deliveryAreas=body.deliveryAreas.map(x=>field(x,80,"Delivery area",1).trim());
 if(new Set(deliveryAreas.map(x=>x.toLowerCase())).size!==deliveryAreas.length||body.deliveryEnabled&&!deliveryAreas.length)fail(400,"INVALID_SETTINGS","Use unique delivery areas.");
 return {pickupEnabled:body.pickupEnabled,deliveryEnabled:body.deliveryEnabled,deliveryAreas,deliveryFeeMinor:int(body.deliveryFeeMinor,"Delivery fee",0,10000000),deliveryMinimumMinor:int(body.deliveryMinimumMinor,"Minimum",0,2000000000),pickupInstructions:field(body.pickupInstructions,500,"Pickup instructions").trim(),fulfillmentVersion:int(body.fulfillmentVersion,"Version",1,2000000000)};
}
