import {createHmac,randomUUID,timingSafeEqual} from "node:crypto";
import {fail} from "./menu-helpers";
type Claim={key:string;customer:string;slug:string;hash:string;subtotal:number;exp:number;fulfillment?:{hash:string;version:number;fee:number;total:number}};
function signature(data:string){const secret=process.env.BETTER_AUTH_SECRET;if(!secret)throw Error("Order signing unavailable");return createHmac("sha256",secret).update("dineflow-online-review-v1:"+data).digest("base64url");}
export function issueOrderToken(customer:string,slug:string,hash:string,subtotal:number,fulfillment?:Claim["fulfillment"]){
 const claim:Claim={key:randomUUID(),customer,slug,hash,subtotal,fulfillment,exp:Date.now()+15*60_000};
 const data=Buffer.from(JSON.stringify(claim)).toString("base64url");return data+"."+signature(data);
}
export function verifyOrderToken(token:unknown,customer:string,slug:string):Claim{
 if(typeof token!=="string"||token.length>1500)fail(400,"INVALID_REVIEW","Review your cart first.");
 const parts=token.split(".");if(parts.length!==2||!parts[0]||!parts[1])fail(400,"INVALID_REVIEW","Review your cart first.");
 const [data,sig]=parts as [string,string];const expected=signature(data);
 if(!/^[A-Za-z0-9_-]{43}$/.test(sig)||sig.length!==expected.length||!timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))fail(400,"INVALID_REVIEW","Review your cart first.");
 let claim:Claim;try{claim=JSON.parse(Buffer.from(data,"base64url").toString("utf8"));}catch{return fail(400,"INVALID_REVIEW","Review your cart first.");}
 if(!claim||typeof claim.key!=="string"||typeof claim.hash!=="string"||!Number.isSafeInteger(claim.subtotal)||!Number.isSafeInteger(claim.exp))fail(400,"INVALID_REVIEW","Review your cart first.");
 if(claim.customer!==customer||claim.slug!==slug)fail(403,"REVIEW_ACCOUNT_MISMATCH","Sign in to the account that reviewed this cart.");
 return claim;
}
