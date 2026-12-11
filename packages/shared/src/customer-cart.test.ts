import assert from "node:assert/strict";
import {test} from "node:test";
import {addCartEntry,cartKey,makeCartEntry,readCart,selectCartOption,CART_LIMIT} from "./customer-cart";
import type {PublicMenuItem} from "./public-menu";
const dish:PublicMenuItem={id:"item",version:2,categoryId:"cat",nameFa:"غذا",namePs:"خواړه",nameEn:"Dish",description:"",allergens:[],priceMinor:12500,soldOut:false,preparationMinutes:null,imageId:null,groups:[{id:"size",version:3,minSelections:1,maxSelections:1,nameFa:"اندازه",namePs:"اندازه",nameEn:"Size",options:[{id:"small",nameFa:"کوچک",namePs:"کوچنی",nameEn:"Small",deltaMinor:0},{id:"large",nameFa:"بزرگ",namePs:"لوی",nameEn:"Large",deltaMinor:2500}]}]};
test("cart requires active valid selections and preserves exact versions and integer prices",()=>{
 assert.equal(makeCartEntry(dish,{},2,""),null);
 assert.equal(makeCartEntry(dish,{size:["unknown"]},2,""),null);
 assert.equal(makeCartEntry(dish,{size:["small","large"]},2,""),null);
 assert.equal(makeCartEntry(dish,{size:["large"]},100,""),null);
 assert.equal(makeCartEntry({...dish,soldOut:true},{size:["large"]},1,""),null);
 const entry=makeCartEntry(dish,{size:["large"]},2," no onions ")!;
 assert.equal(entry.unitMinor,15000);assert.equal(entry.line.quantity,2);assert.equal(entry.line.itemVersion,2);
 assert.deepEqual(entry.line.selections,[{groupId:"size",version:3,optionIds:["large"]}]);
 assert.equal(entry.line.note,"no onions");assert.deepEqual(readCart(JSON.stringify([entry])),[entry]);
 assert.deepEqual(readCart("not JSON"),[]);assert.deepEqual(readCart(JSON.stringify([{line:{quantity:-1}}])),[]);
});
test("single choice changes selection, identical lines merge, revisions and notes stay separate",()=>{
 const group=dish.groups[0]!;assert.deepEqual(selectCartOption({size:["small"]},group,"large"),{size:["large"]});
 const a=makeCartEntry(dish,{size:["large"]},2,"")!,b=makeCartEntry(dish,{size:["large"]},3,"")!;
 assert.equal(cartKey(a),cartKey(b));assert.equal(addCartEntry([a],b)![0]!.line.quantity,5);
 assert.equal(addCartEntry([{...a,line:{...a.line,quantity:98}}],b),null);
 const changed=makeCartEntry({...dish,version:3},{size:["large"]},2,"")!;assert.equal(addCartEntry([a],changed)!.length,2);
 const full=Array.from({length:CART_LIMIT},(_,i)=>({...a,line:{...a.line,note:String(i)}}));
 assert.equal(addCartEntry(full,b),null);
});
