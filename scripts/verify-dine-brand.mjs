import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const a=JSON.parse(readFileSync("apps/mobile/app.json","utf8")).expo;
assert.equal(a.name,"Dine");assert.equal(a.slug,"dineflow-waiter");assert.equal(a.scheme,"dineflow");assert.equal(a.android.package,"com.dineflow.waiter");assert.equal(a.ios.bundleIdentifier,"com.dineflow.waiter");assert.equal(a.extra.eas.projectId,"4175e521-e007-4ee0-814a-5715d8ed5b32");assert.equal(a.updates.url,"https://u.expo.dev/"+a.extra.eas.projectId);assert.equal(a.runtimeVersion.policy,"appVersion");assert.ok(a.android.versionCode>=2);
function png(path){const b=readFileSync(path);assert.equal(b.subarray(0,8).toString("hex"),"89504e470d0a1a0a");assert.equal(b.readUInt32BE(16),1024);assert.equal(b.readUInt32BE(20),1024);return b;}
assert.deepEqual(png("apps/mobile/assets/dine-icon.png"),png("apps/web/public/dine-icon.png"));
assert.ok(png("apps/mobile/assets/dine-adaptive.png").includes(Buffer.from("tRNS")));
for(const path of ["apps/mobile/app/index.tsx","apps/mobile/app/sign-in.tsx","apps/web/src/app/layout.tsx","apps/web/src/app/login/page.tsx","apps/web/src/components/role-shell.tsx","apps/web/src/components/customer-workspace.tsx","apps/web/src/components/guest-shell.tsx"]){const s=readFileSync(path,"utf8");assert.ok(s.includes("dine-icon.png"),path);assert.ok(!s.includes("DineFlow"),path);}
console.info("PASS Dine visual rebrand and preserved application/update identity.");
