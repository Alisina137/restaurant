import test from "node:test";import assert from "node:assert/strict";import {allowsWorkspace,verifiedWorkspaceKey} from "./platform-access";
test("cross-platform access matrix denies unknown roles and wrong audiences",()=>{
 for(const role of ["platform_admin","owner","manager","cashier","kitchen","waiter","customer","unknown",null]){
  assert.equal(allowsWorkspace(role,"web","staff"),["platform_admin","owner","manager","cashier","kitchen"].includes(String(role)));
  assert.equal(allowsWorkspace(role,"mobile","staff"),role==="waiter");
  assert.equal(allowsWorkspace(role,"web","customer"),role==="customer");
  assert.equal(allowsWorkspace(role,"mobile","customer"),role==="customer");
 }
});
test("private workspace identity changes for user, tenant or role",()=>{
 const a={user:{id:"u"},tenantId:"a",role:"owner"};
 assert.equal(verifiedWorkspaceKey({...a}),verifiedWorkspaceKey(a));
 for(const b of [{...a,user:{id:"v"}},{...a,tenantId:"b"},{...a,role:"manager"}])assert.notEqual(verifiedWorkspaceKey(a),verifiedWorkspaceKey(b));
});
