import assert from "node:assert/strict";
import test from "node:test";
import {reservationStart,validReservation,reservationActions,reservationCopy} from "./reservations";
test("strict Kabul time and lifecycle",()=>{
 assert.equal(reservationStart("2026-02-30","12:00"),null);assert.equal(reservationStart("2026-12-12","12:15"),null);
 assert.equal(reservationStart("2026-12-12","12:30")?.toISOString(),"2026-12-12T08:00:00.000Z");
 const input={date:"2026-12-12",time:"12:30",partySize:4,phone:"0701234567",note:""};
 const now=Date.parse("2026-12-12T07:00:00Z");assert.ok(validReservation(input,now));assert.equal(validReservation({...input,partySize:21},now),false);assert.equal(validReservation(input,now+40*60000),false);
 assert.deepEqual(reservationActions("requested",true,"2026-12-12T08:00:00Z",now),["confirmed","declined"]);
 assert.deepEqual(reservationActions("confirmed",false,"2026-12-12T08:00:00Z",now),["cancelled"]);assert.deepEqual(reservationActions("completed",true,"2026-12-12T08:00:00Z",now),[]);
 for(const l of ["en","fa-AF","ps-AF"] as const)assert.ok(Object.values(reservationCopy(l)).every(Boolean));
});
