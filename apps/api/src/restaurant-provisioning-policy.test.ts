import test from "node:test";
import assert from "node:assert/strict";
import {legacyFixtureMode} from "./restaurant-provisioning-policy";
import {restaurantLoginUsername} from "@dineflow/shared";
test("public signup is blocked except on disposable localhost CI database",()=>{
 assert.equal(legacyFixtureMode({CI:"true",NODE_ENV:"development",
  DATABASE_URL:"postgresql://test:pwd@localhost:5432/dineflow_ci"} as NodeJS.ProcessEnv),true);
 assert.equal(legacyFixtureMode({CI:"true",NODE_ENV:"development",
  DATABASE_URL:"postgresql://test:pwd@127.0.0.1:5432/dineflow_ci"} as NodeJS.ProcessEnv),true);
 for(const env of [
  {CI:"true",NODE_ENV:"production",DATABASE_URL:"postgresql://x@y@localhost:5432/dineflow_ci"},
  {CI:"false",NODE_ENV:"development",DATABASE_URL:"postgresql://x@y@localhost:5432/dineflow_ci"},
  {CI:"true",NODE_ENV:"development",DATABASE_URL:"postgresql://a:b@postgres.neon.tech:5432/dineflow_ci"},
  {CI:"true",NODE_ENV:"development",DATABASE_URL:"postgresql://a:b@localhost:5432/neondb"},
  {}
 ])assert.equal(legacyFixtureMode(env as NodeJS.ProcessEnv),false);
});
test("two restaurants can reuse visible username but have different internal identities",()=>{
 assert.equal(restaurantLoginUsername("my-cafe","waiter_one"),"my_cafe__waiter_one");
 assert.equal(restaurantLoginUsername("another-cafe","waiter_one"),"another_cafe__waiter_one");
 assert.notEqual(restaurantLoginUsername("my-cafe","waiter_one"),
  restaurantLoginUsername("another-cafe","waiter_one"));
});
test("rejects malformed restaurant and user identifiers",()=>{
 for(const [slug,alias] of [
  ["x","waiter"],["../other","waiter"],["my-cafe","a"],
  ["my-cafe","OWNER!"],["my-cafe","../../admin"],
  ["my-cafe","x".repeat(31)],["my cafe","waiter"],
  ["my-cafe","admin@example.com"]
 ])assert.throws(()=>restaurantLoginUsername(slug!,alias!));
});
