import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const json = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const app = json("../apps/mobile/app.json").expo;
const eas = json("../apps/mobile/eas.json");
const mobile = json("../apps/mobile/package.json");
const projectId = "4175e521-e007-4ee0-814a-5715d8ed5b32";
const api = "https://dineflow-api-npd2.onrender.com";

test("Step 4 Android app is linked to the existing Expo project", () => {
  assert.equal(app.extra?.eas?.projectId, projectId);
  assert.equal(app.owner, "alisina137");
  assert.equal(app.updates?.url, "https://u.expo.dev/" + projectId);
  assert.equal(app.updates?.checkAutomatically, "ON_LOAD");
  assert.equal(app.android?.package, "com.dineflow.waiter");
  assert.equal(app.scheme, "dineflow");
  assert.equal(app.runtimeVersion?.policy, "appVersion");
});

test("Step 4 preview uses installable Android APK and public HTTPS API", () => {
  assert.equal(eas.build?.preview?.android?.buildType, "apk");
  assert.equal(eas.build?.preview?.distribution, "internal");
  assert.equal(eas.build?.preview?.channel, "preview");
  assert.equal(eas.build?.preview?.environment, "preview");
  assert.equal(eas.build?.preview?.pnpm, "10.20.0");
  assert.equal(eas.build?.preview?.corepack, true);
  assert.equal(eas.build?.preview?.env?.EAS_NO_FROZEN_LOCKFILE, "1");
  assert.equal(eas.build?.preview?.env?.EXPO_PUBLIC_API_URL, api);
  assert.equal(eas.build?.production?.channel, "production");
  assert.match(new URL(eas.build.preview.env.EXPO_PUBLIC_API_URL).protocol, /^https:$/);
});

test("Step 4 OTA client is explicit in SDK 57 dependencies", () => {
  assert.match(mobile.dependencies?.expo ?? "", /^~57\./);
  assert.match(mobile.dependencies?.["expo-updates"] ?? "", /^~57\./);
  assert.ok(!("newArchEnabled" in app), "SDK 57 always uses the new architecture");
});
