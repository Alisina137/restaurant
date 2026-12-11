import assert from "node:assert/strict";
import {test} from "node:test";
import {phase46RoleAllowed, validateCustomerRegistration} from "./customer-auth-policy";
test("only customer and waiter have native access; only customer has both",()=>{
 for(const role of ["owner","manager","cashier","kitchen","platform_admin","waiter","customer","unknown",null]){
  assert.equal(phase46RoleAllowed(role,"mobile"),role==="waiter"||role==="customer");
  assert.equal(phase46RoleAllowed(role,"web"),["owner","manager","cashier","kitchen","platform_admin","customer"].includes(String(role)));
 }
});
test("public registration accepts identity fields only and rejects scoped employee aliases",()=>{
 const valid={name:"Customer",email:"customer@example.com",username:"customer123",password:"private-password123"};
 assert.deepEqual(validateCustomerRegistration(valid),valid);
 for(const extra of [{role:"owner"},{role:"waiter"},{tenantId:"tenant"},{emailVerified:true},{isAdmin:true}]){
  assert.equal(validateCustomerRegistration({...valid,...extra}),null);
 }
 assert.equal(validateCustomerRegistration({...valid,username:"restaurant__waiter"}),null);
 assert.equal(validateCustomerRegistration({...valid,email:"id@provisioned.dineflow.invalid"}),null);
 assert.equal(validateCustomerRegistration({...valid,password:"short"}),null);
});
