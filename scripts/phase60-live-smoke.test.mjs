import test from "node:test";import assert from "node:assert/strict";import {targets,runLiveSmoke} from "./phase60-live-smoke.mjs";
const map=new Map(targets.map(([id,surface,path,status,body])=>[surface+path,{status,body}]));
function mock(fail=""){return async(url,init)=>{
 const u=new URL(url),surface=u.hostname==="dineflow-api-npd2.onrender.com"?"api":"web";
 assert.equal(u.protocol,"https:");assert.ok(["dineflow-api-npd2.onrender.com","dineflow-web.onrender.com"].includes(u.hostname));assert.equal(init.method,"GET");assert.equal(init.credentials,"omit");assert.equal(init.redirect,"manual");assert.ok(init.signal);
 const t=map.get(surface+u.pathname+u.search);assert.ok(t);
 if(u.pathname===fail)throw Error("not reachable");
 return surface==="web"?new Response("<html></html>",{status:t.status,headers:{"content-type":"text/html"}}):Response.json({status:t.body??"denied"},{status:t.status});
};}
test("public read-only smoke covers all explicit surfaces and never implies private/device acceptance",async()=>{
 const r=await runLiveSmoke(mock());assert.equal(r.results.length,23);assert.equal(r.passed,true);assert.equal(r.authenticatedJourneysVerified,false);assert.equal(r.physicalDeviceVerified,false);
});
test("failed readiness is a HOLD even when web shell succeeds",async()=>{
 const r=await runLiveSmoke(mock("/api/health/ready"));assert.equal(r.passed,false);assert.equal(r.results.find(x=>x.id==="api_database_ready").status,null);
});
