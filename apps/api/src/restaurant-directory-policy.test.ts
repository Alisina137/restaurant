import assert from "node:assert/strict";
import {test} from "node:test";
import {directoryQuery,isOpen,validateProfile,validateHours} from "./restaurant-directory-policy";
import {emptyDirectoryProfile,LOCALES,directoryCopy,CUISINES,cuisineLabel} from "@dineflow/shared";
test("publication is opt-in and validates public fields without accepting tenant or featured overrides",()=>{
 assert.ok(validateProfile(emptyDirectoryProfile));
 assert.equal(validateProfile({...emptyDirectoryProfile,published:true}),null);
 const data={...emptyDirectoryProfile,published:true,province:"Kabul",city:"Kabul",address:"Central",cuisine:"afghan"};
 assert.ok(validateProfile(data));
 for(const extra of [{tenantId:"wrong"},{featured:true},{coverUrl:"javascript:alert(1)"},{logoUrl:"http://example.com/a"},{province:"invalid"}])assert.equal(validateProfile({...data,...extra}),null);
});
test("opening hours use Kabul time including midnight and unknown hours",()=>{
 const hours=[{day:5,open:"22:00",close:"02:00"}];
 assert.equal(isOpen([],new Date("2026-12-11T19:00:00Z")),null);
 assert.equal(isOpen(hours,new Date("2026-12-11T19:00:00Z")),true);
 assert.equal(isOpen(hours,new Date("2026-12-11T21:30:00Z")),false);
 assert.equal(validateHours([{day:5,open:"25:00",close:"10:00"}]),null);
 assert.equal(validateHours([...hours,...hours]),null);
});
test("directory pagination and filters are bounded",()=>{
 assert.ok(directoryQuery({q:"Kabul",limit:"20",offset:"0",cuisine:"afghan",open:"true"}));
 for(const q of [{limit:"51"},{offset:"-1"},{q:["a","b"]},{sort:"random"},{province:"not-province"}])assert.equal(directoryQuery(q),null);
});
test("all directory labels and categories are translated",()=>{
 for(const locale of LOCALES){assert.deepEqual(Object.keys(directoryCopy(locale)),Object.keys(directoryCopy("en")));for(const c of CUISINES)assert.ok(cuisineLabel(locale,c));}
});
