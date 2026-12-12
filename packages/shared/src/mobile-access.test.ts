import test from "node:test";import assert from "node:assert/strict";import {mobileWaiterState,mobileWaiterMayMount,mobileEntryCopy} from "./mobile-access";
test("only the same verified waiter may open waiter workspace",()=>{
 for(const role of ["owner","manager","cashier","kitchen","platform_admin","customer","unknown"])assert.equal(mobileWaiterState("a",{role,user:{id:"a"}}),"denied");
 assert.equal(mobileWaiterState("a",{role:"waiter",user:{id:"b"}}),"denied");
 assert.equal(mobileWaiterState("a",{role:"waiter",user:{id:"a"}}),"ready");
 assert.equal(mobileWaiterState("a",{role:"waiter",user:{id:"a"},needsActivation:true}),"activation");
 assert.equal(mobileWaiterState(null),"guest");assert.equal(mobileWaiterState("a",undefined,401),"guest");assert.equal(mobileWaiterState("a",undefined,403),"denied");
 assert.equal(mobileWaiterState("a",undefined,428,"RESTAURANT_SELECTION_REQUIRED"),"denied");
 assert.equal(mobileWaiterState("a",undefined,428,"ACTIVATION_REQUIRED"),"activation");assert.equal(mobileWaiterState("a",undefined,503),"unavailable");
 for(const state of ["checking","guest","ready","activation","denied","unavailable"] as const){assert.equal(mobileWaiterMayMount(state),state==="ready");assert.equal(mobileWaiterMayMount(state,true),state==="activation");}
 for(const locale of ["en","fa-AF","ps-AF"] as const)assert.ok(Object.values(mobileEntryCopy(locale)).every(Boolean));
});
