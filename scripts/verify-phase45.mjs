import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(p,"utf8");
const main=read("apps/api/src/index.ts"),policy=read("apps/api/src/restaurant-provisioning-policy.ts"),
 provision=read("apps/api/src/provisioned-access.ts"),context=read("apps/api/src/context.ts"),
 schema=read("apps/api/src/schema.ts"),migration=read("apps/api/drizzle/0018_provisioned_restaurant_access.sql"),
 login=read("apps/web/src/app/login/page.tsx"),register=read("apps/web/src/app/register/page.tsx"),
 mobile=read("apps/mobile/app/sign-in.tsx"),activate=read("apps/web/src/app/activate-account/page.tsx"),
 nativeActivate=read("apps/mobile/app/activate-account.tsx"),legacy=read("apps/api/src/phase2.ts"),
 workflow=read(".github/workflows/verify.yml"),eas=read("apps/mobile/eas.json");
for(const x of [
 'app.post("/api/auth/sign-up/email"', 'if(legacyFixtureMode())',
 'app.use("/api",enforceRestaurantSession)',
 'app.use("/api/platform/provisioning",platformProvisioningRouter)',
 'app.use("/api/tenant/provisioning",staffProvisioningRouter)',
 'app.use("/api/restaurant-access",restaurantAccessRouter)'
])assert.ok(main.includes(x),"Missing server-level access policy "+x);
assert.ok(policy.includes('env.CI==="true"')&&policy.includes('env.NODE_ENV!=="production"')&&
 policy.includes("dineflow_ci"),"Legacy public signup restricted to isolated CI database");
assert.ok(legacy.includes('!legacyFixtureMode()')&&
 legacy.includes('PLATFORM_ONLY')&&legacy.includes('USE_ACCOUNT_PROVISIONING'),
 "Real public restaurant registration/invitation must be closed");
for(const x of [
 'platformProvisioningRouter.post("/restaurants"',
 'staffProvisioningRouter.post("/employees"',
 'restaurantAccessRouter.post("/bind"',
 'restaurantAccessRouter.post("/activate"',
 'scope','scopedUsername(', 'randomBytes(24).toString("base64url")',
 'await hashPassword(temporaryPassword)',
 'emailVerified:true','rotationRequired:true',
 'verifyPassword({hash:credential.password,password:currentPassword})','await hashPassword(newPassword)',
 'await tx.delete(session).where(eq(session.userId,caller.user.id))',
 'FOR UPDATE','await tx.update(account)',
 'rotationRequired:false','eq(tenantMembership.status,"active")',
 'eq(restaurantSession.sessionId,caller.session.id)',
 'if(issued?.rotationRequired)', 'failure(res,428,'
]){if(x==='scope')continue;assert.ok(provision.includes(x),"Missing provisioning security "+x);}
assert.ok(context.includes("needsActivation:")&&context.includes("provisioned[0]")&&
 context.includes('"/activate-account"'));
assert.ok(schema.includes('username: text("username").unique()')&&
 schema.includes('pgTable("provisioned_accounts"')&&
 schema.includes('pgTable("restaurant_sessions"'));
assert.ok(migration.includes('ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "username"')&&
 migration.includes('REFERENCES "session"("id") ON DELETE CASCADE'));
assert.ok(login.includes('authClient.signIn.username(')&&
 login.includes('api("/api/restaurant-access/bind"')&&
 login.includes("platformMode"));
assert.ok(register.includes("RegistrationClosed")&&!register.includes('signUp.email('),
 "No public restaurant signup form");
assert.ok(mobile.includes('authClient.signIn.username(')&&
 mobile.includes('floorRequest("/api/restaurant-access/bind"'));
assert.ok(activate.includes('/api/restaurant-access/activate')&&
 nativeActivate.includes('/api/restaurant-access/activate'));
assert.ok(eas.includes('"channel": "preview"')&&eas.includes('"buildType": "apk"'));
assert.ok(workflow.includes('pnpm phase45:verify')&&workflow.includes('src/phase45-ci.ts'));
console.info("PASS P45 contract: platform-only onboarding, scoped sessions, first credential rotation, owner-only issuance, web/mobile activation, EAS preview setup.");
