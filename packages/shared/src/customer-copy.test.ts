import assert from "node:assert/strict";
import {test} from "node:test";
import {customerCopy} from "./customer-copy";
import {LOCALES,direction} from "./index";
test("customer authentication text is complete in each supported language",()=>{
 const keys=Object.keys(customerCopy("en"));
 for(const locale of LOCALES){
  const copy=customerCopy(locale);
  assert.deepEqual(Object.keys(copy),keys);
  for(const label of Object.values(copy))assert.ok(label.trim().length>0);
  assert.equal(direction(locale),locale==="en"?"ltr":"rtl");
 }
});
