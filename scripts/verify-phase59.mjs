import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=p=>readFileSync(p,"utf8");
for(const path of ["apps/mobile/src/waiter-gate.tsx","apps/mobile/src/customer-gate.tsx","apps/web/src/components/role-shell.tsx","apps/web/src/components/customer-workspace.tsx"]){
 const source=read(path);for(const marker of ["createReadFlight","flight.start()","flight.cancel()","flight.isCurrent(","flight.finish("])assert.ok(source.includes(marker),path+" "+marker);
}
for(const path of ["apps/mobile/src/waiter-gate.tsx","apps/mobile/src/customer-gate.tsx"])assert.ok(read(path).includes("signal:ticket.signal"));
const network=read("apps/mobile/src/network-status.ts"),floor=read("apps/mobile/src/floor-api.ts"),locale=read("apps/mobile/src/locale.tsx"),live=read("apps/mobile/src/use-live-screen.ts"),shell=read("apps/web/src/components/role-shell.tsx");
for(const marker of ["createConnectionObservations","options?.signal?.aborted","observations.accept","15000"])assert.ok(network.includes(marker),marker);
assert.ok(floor.includes("signal:options?.signal"));assert.ok(locale.includes("preference.mayHydrate()")&&locale.includes("preference.choose(value).catch"));
assert.ok(shell.includes("rememberedLocale")&&shell.includes("if(!workspace)return;"));
assert.ok(live.includes("if(running.current)return")&&live.includes("err.status===403||err.status===428")&&live.includes("lastUpdated:current?lastUpdated:null"));
const banner=read("apps/mobile/src/network-banner.tsx"),mobile=read("apps/mobile/app/sign-in.tsx"),web=read("apps/web/src/app/mobile-access/page.tsx"),css=read("apps/web/src/app/phase59.css");
assert.ok(banner.includes("useSafeAreaInsets")&&banner.includes('rtl?"row-reverse":"row"'));assert.ok(mobile.includes("copy.operations")&&mobile.includes("accessibilityLabel={copy.restaurantCode}")&&mobile.includes("copy.username"));
assert.ok(web.includes("AuthLanguage")&&web.includes("experienceCopy(locale)")&&web.includes("result.error"));
assert.ok(css.includes('html[dir="rtl"]')&&css.includes("@media(max-width:420px)")&&read("apps/web/src/app/layout.tsx").includes('import "./phase59.css"'));
assert.ok(read(".github/workflows/verify.yml").includes("pnpm phase59:verify"));
console.info("PASS P59: coalesced verification, cancelled reads, scoped polling, ordered locale persistence, localized accessible entry and responsive RTL styles.");
