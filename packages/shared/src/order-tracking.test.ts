import assert from "node:assert/strict";
import test from "node:test";
import {orderTimeline,orderUpdateLabel,trackingCopy,type OrderUpdate} from "./order-tracking";
const base={orderId:"o",restaurantName:"R",createdAt:"2026-01-01T00:00:00Z"} as const;
test("tracking sequence preserves confirmed lifecycle even when timestamps tie",()=>{
 const updates:OrderUpdate[]=[{...base,id:"a",status:"accepted",fulfillmentStatus:"ready"},{...base,id:"b",status:"submitted",fulfillmentStatus:null},{...base,id:"c",status:"accepted",fulfillmentStatus:null},{...base,id:"d",status:"accepted",fulfillmentStatus:"preparing"}];
 assert.deepEqual(orderTimeline(updates).map(x=>x.id),["b","c","d","a"]);assert.equal(updates[0]?.id,"a");
 for(const locale of ["en","fa-AF","ps-AF"] as const){assert.ok(trackingCopy(locale).notice);for(const e of updates)assert.ok(orderUpdateLabel(e,locale));}
});
