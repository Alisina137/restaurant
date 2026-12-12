# Phase 60 — Final production acceptance (SDW v10)

**Release decision: HOLD pending real external acceptance.** CI and a live Render deployment are software evidence, not a signed restaurant pilot or proof that an APK installs. Preserve all existing production records and signing identities. No paid builds, no EAS cloud build, and no production schema changes are requested for this phase.

## Scope and gates

| Gate | Evidence |
|---|---|
| 60A/60B | Existing full regression workflow; Phase 45 provisioned owner/waiter plus manager/cashier/kitchen lifecycle and web/mobile boundary checks, platform checks, separate customer checks. Phase 43 expanded to 84 built-web/API probes. |
| 60C/60D | Disposable CI real API restaurant and customer lifecycle suites, including QR, kitchen, receipts, finance, order history, pickup/delivery, reservation conflicts, reviews and favorites. Real staffed journeys remain operator-observed. |
| 60E | Compare current journal to Neon production migration inventory; check readiness, isolation, backups/restore evidence, security and bounded load rehearsal. No new migration. |
| 60F | Diagnose actual Redmi 12 installation error; verify APK bytes, signature, supported ABIs, min SDK and preview metadata before a replacement. |
| 60G | Cancel abandoned native startup identity reads. Preserve P59 localization, role gates and navigation; real RTL/device usability remains unverified. |
| 60H/60I | Successful exact-SHA main CI, matching Render deployment, public HTTPS smoke, applicable OTA and physical device acceptance. |
| 60J | Explicit real owner and independent platform decision; no automated GO, no claim that physical or financial acceptance passed. Retain all Phase 44 manual gates. |

## Windows: inspect the existing APK before building again

Use the official Android Platform Tools and an authorized connected phone. Charge the Redmi, enable Developer options and USB debugging, and connect a data-capable USB cable. Download the existing APK to the laptop and select its actual path. From `D:\projects\rest`:

```powershell
git pull --ff-only origin main
$apk = Read-Host "Enter the full path of the downloaded APK"
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\diagnose-android-install.ps1 -Apk $apk
```

The script is read-only unless `-Install` is explicitly given. It reports SHA-256, ZIP native library ABIs, device SDK/ABIs and whether DineFlow is already installed. To reproduce the exact installation failure without uninstalling or forcing a downgrade:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\diagnose-android-install.ps1 -Apk $apk -Install
```

Keep Google Play Protect enabled. Record the actual INSTALL_FAILED error. A signing mismatch needs the original certificate, unsupported ABI needs compatible native libraries, invalid APK needs integrity investigation, and user restriction needs review of the device's permitted installation policy. Do not infer which failure occurred from the generic MIUI message.

## SDW v10 signed Android pipeline

The manual workflow `Build signed Android preview (SDW v10)` is prepared, **not executed or validated on a real Gradle runner yet**. It only accepts main and a matching successful verification run. It uses a standard public-repository runner, not EAS Build; confirm account storage/usage before triggering. It intentionally refuses to proceed without a reviewed committed pnpm-lock.yaml and all existing signing inputs. Do not change repository visibility or create a new certificate to bypass these gates.

1. If a replacement is justified, review the locally generated lockfile against the exact main revision and the last native build; commit only the reviewed lockfile and verify CI. If actual native compatibility changes, review runtime/version policy before publishing rather than silently reusing 0.1.0.
2. Obtain the existing Android keystore via the authenticated Expo CLI `npx eas-cli@latest credentials --platform android` (preview). Keep private files outside the repository. Verify the original certificate digest using Android SDK apksigner against the trusted previous APK. Never paste secrets in chat or commit them.
3. Configure GitHub repository Actions secrets: DINEFLOW_ANDROID_KEYSTORE_B64 (base64 of existing keystore), DINEFLOW_ANDROID_KEYSTORE_PASSWORD, DINEFLOW_ANDROID_KEY_ALIAS, DINEFLOW_ANDROID_KEY_PASSWORD, DINEFLOW_ANDROID_CERT_SHA256 (64 hexadecimal digits of the original SHA-256 certificate digest). Configure only in authorized secure settings. Use no new signing identity.
4. Under Actions choose the manual signed Android preview workflow on main and supply the reviewed full SHA. Do not start if native/runtime review or storage allowance is unresolved. Build stages use Expo prebuild, Java 17 and Gradle; signing secrets are not passed into dependency installation or compilation. Temporary generated config includes expo-channel-name=preview; tracked app.json and runtime remain unchanged.
5. The workflow aligns and signs the output, verifies the exact original certificate, package, runtime/channel, ARM ABI support, min SDK, ZIP integrity and SHA-256. Only a verified APK and public metadata are uploaded, with one-day retention. A passing parser unit test is not a verified build; a passing APK build is not a verified physical installation. Download the actual artifact zip, extract DineFlow.apk, and test it on the Redmi and the previous supported phone. Preserve the original APK.

## Live HTTPS evidence

```powershell
cd D:\projects\rest
pnpm phase60:live
```

This checks 23 explicit read-only hosted routes with bounded requests. Alternatively run Actions → Phase 60 public production smoke → Run workflow after matching Render deployment. No cookies or credentials are sent; HTTP shells do not certify interactive hydration. The probe cannot approve a real pilot.

## Real acceptance checklist (all outstanding unless separately documented)

- [ ] Install and launch the intended APK on Redmi 12 and prior supported device; record binary hash, Android SDK, ABI, version and exact applied OTA update ID.
- [ ] Test customer self-registration and verification, sign-in/recovery, restaurant discovery, cart/review, pickup and delivery, order status/cancellation, reservation conflict, review eligibility, favorites and sign-out on both surfaces.
- [ ] Test platform provisioning, owner credential rotation, manager/cashier/kitchen/web-only accounts, waiter/mobile-only account, wrong restaurant, revoked sessions and customer/staff separation.
- [ ] Complete one supervised restaurant shift with real test tenant, including QR/PIN, waiter offline retry, kitchen readiness/handoff, cashier reconciliation, receipt/refund/print and actual payment-provider verification if used. Never create artificial orders in active restaurant accounts.
- [ ] Test Dari/Pashto/English persistence, RTL, keyboard, safe areas, weak network and screen-reader behavior on target devices.
- [ ] Verify isolated backup restore, schema-compatible rollback, monitoring, critical incident handling and real tenant release evidence.
- [ ] Obtain current owner and independent platform approval in the secure operator log, with all Phase 44 manual requirements. No fabricated evidence, production approval or closure.

The planned roadmap ends at Phase 60; this is not a guarantee that every product requirement or physical operation is ready. Record genuine failures and unresolved gates as HOLD. OTA publication is separate from APK installation.
