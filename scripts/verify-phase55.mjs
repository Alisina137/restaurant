import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=p=>readFileSync(p,"utf8"),layout=read("apps/mobile/app/(customer)/_layout.tsx"),gate=read("apps/mobile/src/customer-gate.tsx"),index=read("apps/mobile/app/index.tsx"),account=read("apps/mobile/app/customer-account.tsx"),recovery=read("apps/mobile/app/forgot-password.tsx");
for(const route of ["customer-explore","customer-my-orders","customer-bookings","customer-favorites","customer-profile"]){assert.ok(layout.includes('name="'+route+'"'));const page=read("apps/mobile/app/(customer)/"+route+".tsx");if(["customer-my-orders","customer-bookings","customer-favorites"].includes(route))assert.ok(page.includes("<CustomerGate>"));}
for(const term of ["useFocusEffect","AppState","/api/customer/me","result.id!==id","seq.current","state===\"customer\""])assert.ok(gate.includes(term),"Missing identity protection "+term);
assert.ok(index.includes('customerTabPaths["customer-explore"]')&&index.includes('ctx.role!=="waiter"'));
assert.ok(account.includes('audience:"customer"')&&account.includes("result.error")&&account.includes("currentPerson"));
assert.ok(recovery.includes("recoveryDestination(audience)")&&recovery.includes("goBack"));
for(const p of ["customer-orders","customer-reservations","customer-reputation","restaurants"])assert.ok(read("apps/mobile/app/"+p+".tsx").includes("<Redirect href="),"Legacy route must resolve to customer tabs");
assert.ok(read(".github/workflows/verify.yml").includes("pnpm phase55:verify"));
console.info("PASS P55: five customer tabs, role/session checks, guest browsing, legacy route compatibility, customer-specific recovery.");
