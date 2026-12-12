import test from "node:test";import assert from "node:assert/strict";import {createReadFlight,createConnectionObservations,createLocalePreference,experienceCopy} from "./experience";import type {Locale} from "./index";
test("focus bursts share a single live verification; hide cancels without accepting stale results",()=>{
 const flight=createReadFlight(),first=flight.start()!;assert.ok(first);assert.equal(flight.start(),null);assert.ok(flight.isCurrent(first));flight.cancel();assert.ok(first.signal.aborted);
 const second=flight.start()!;assert.equal(flight.isCurrent(first),false);flight.finish(first);assert.ok(flight.isCurrent(second));flight.finish(second);assert.ok(flight.start());
});
test("deliberate cancellations and out-of-order network responses never overwrite newer observations",()=>{
 const tracker=createConnectionObservations(),a=tracker.start(),b=tracker.start(),c=tracker.start();
 assert.equal(tracker.accept(b),true);assert.equal(tracker.accept(a),false);assert.equal(tracker.accept(c,true),false);
 assert.equal(tracker.accept(tracker.start()),true);
});
test("rapid language changes write in order and win over late hydration",async()=>{
 const values:Locale[]=[];let unblock!:()=>void;const gate=new Promise<void>(r=>{unblock=r;});
 const pref=createLocalePreference(async l=>{if(l==="en")await gate;values.push(l);});
 assert.ok(pref.mayHydrate());const a=pref.choose("en"),b=pref.choose("ps-AF");assert.equal(pref.mayHydrate(),false);
 unblock();await Promise.all([a,b]);assert.deepEqual(values,["en","ps-AF"]);
 const recover=createLocalePreference(async l=>{if(l==="en")throw Error("storage");values.push(l);});await assert.rejects(recover.choose("en"));await recover.choose("fa-AF");assert.equal(values.at(-1),"fa-AF");
});
test("all shared entry and accessibility labels exist in Dari, Pashto and English",()=>{
 const keys=Object.keys(experienceCopy("en"));for(const l of ["en","fa-AF","ps-AF"] as const){assert.deepEqual(Object.keys(experienceCopy(l)),keys);assert.ok(Object.values(experienceCopy(l)).every(Boolean));}
});
