# DineFlow Security and Deployment — Provisioned Restaurant Accounts (Phase 45)

## Scope and status

User-requested update after engineering Phases 1–44: **only the platform administrator can create a restaurant and its owner; each owner creates staff; provisioned accounts must change both temporary username and temporary password before accessing business APIs**. This is a high-risk security migration; it is an additive, data-preserving code change, **not evidence of a deployed service**. **Commercial release remains HOLD** until separate operator acceptance.

User SDW v8 deployment policy: use `D:\projects\restaurant`, commit to GitHub `main` only after verification, keep Next web local and **do not use Netlify**, run Express API on Render, database on Neon, Android internal EAS preview APK and compatible EAS Updates.

## Data and account boundaries

- Auth endpoints permit existing email accounts in a **legacy migration mode**, but public `/api/auth/sign-up/email`, restaurant self-onboarding, issuing or accepting new email invites is closed outside **disposable local GitHub CI**. Historical users, invites, checks, orders and receipt records are not deleted. Do not treat old self-registration code as product signup.
- Platform administrator (from an existing verified, explicitly bootstrapped `platform_admins` record) provisions a restaurant and its owner in one transaction at `POST /api/platform/provisioning/restaurants`. No ordinary authenticated user can register a restaurant.
- Owner issues accounts for manager, waiter, kitchen, or cashier at `POST /api/tenant/provisioning/employees` scoped to their restaurant. Manager cannot issue privileged or ordinary staff identities through this new endpoint.
- Each new identity has an internal synthetic non-deliverable email, globally unique internal tenant-qualified username, salted credential password, one-time generated password, a permanent tenant binding and `rotation_required=true`. The server displays the temporary username/password **only in the protected create response**; share by a secure private method; never put them in issues, tracked documents, logs or screenshots.
- Web and waiter Expo login accept restaurant code + account username/password. Restaurant code is only a locator; server must validate the authenticated account's active membership, then bind **that session** to the restaurant. A correct login at the wrong restaurant must fail. Any provisioned account with missing session binding or pending rotation gets HTTP 428 on business API routes. Existing unrelated restaurant accounts cannot be inspected by a provisioned user.
- First-login activation requires a **different new username and a different new password**. Password change uses Better Auth verification/hash, then DB marks rotation completed and logs the action. Until activation, business APIs remain unavailable. Historic email accounts are preserved; a future controlled migration can onboard them to the new scheme without an automatic reset.
- **Single restaurant scope is a strict product constraint for newly provisioned staff**; active session for one tenant cannot switch to another. User accounts with former membership history are not silently deleted or overwritten.
- Cashier cash and refunds, guest QR/PIN orders, kitchen outbox and platform operational logs retain existing authorization checks. The new login policy does not replace role/tenant validation inside any business API.

## Verified connected environment as of preparation

- GitHub source: `https://github.com/Alisina137/restaurant`; existing 44 phases merged before this change.
- Neon project `restaurant`, project ID `young-haze-53047426`, default production branch `br-young-resonance-be72rho3`, database `neondb`, region AWS Ohio. **Existing: 1 restaurant, 3 users, 3 active memberships, 0 platform admins.** DO NOT apply production 0018 until CI and an authorized migration/back-up procedure are confirmed; do not overwrite these users.
- Render workspace contains **no DineFlow API service** yet. A backend-only `render.yaml` blueprint is provided, but no Render resource was created; Netlify remains untouched.
- EAS: `apps/mobile/eas.json` has Android preview APK channel and separate production profile; `app.json` has runtimeVersion and on-load update policy. **Expo/EAS account project ID, updates URL, native expo-updates integration, build history, signing credentials and preview env are not verified/configured yet. Do not build an APK or claim OTA success until linked.**
- Production API preflight `validateProductionEnvironment` requires protected Neon `DATABASE_URL`, `BETTER_AUTH_SECRET`, a stable Render `BETTER_AUTH_URL`, HTTPS `PUBLIC_WEB_URL`, exact origins, `RESEND_API_KEY` + `MAIL_FROM`, and durable backed-up `MEDIA_LOCAL_DIR`. **A localhost-only web browser cannot supply a public password-recovery callback**, and Render free ephemeral storage is unsuitable for permanent uploaded menu photos. Provide a reachable controlled staging callback and backed-up media storage before public rollout; no fake values.

## Review and verification

- `pnpm phase45:verify`: static role/tenant/activation/migration, web/mobile, EAS and CI guard check.
- `pnpm test`: basic tenant username namespace and disposable-only legacy switch.
- `apps/api/src/phase45-ci.ts`: disposable PostgreSQL seeded integration run after P02. It creates a unique restaurant under the platform test user, owner account and waiter account, confirms wrong-tenant rejection, missing session binding denied, pending rotation denied, both temporary credentials replaced, owner-only staff creation and no privilege escalation, without affecting production.
- `pnpm typecheck`, `pnpm build:web`, Phase 34/43 smoke, P31 load and all original suites remain mandatory.
- Pending real device tests: login, wrong restaurant, first activation, recover/reopen, owner provisioning and manager access on physical Android/desktop; financial and restaurant pilot as in Phase 44.

## Deployment order — intentionally no Netlify

1. **Security code** verified in GitHub PR CI and merged to main. If CI fails, the release is blocked; do not publish insecure partial signup.
2. **Platform operator bootstrap:** establish the verified existing identity that will own platform access. Production Neon currently has no platform admin. Bootstrap only with the audited one-time CLI using exact verified account identity, followed by confirmation. Do not add an anonymous public platform-registration path.
3. **Database:** choose the exact project/branch/db, create restorable backup or snapshot, apply additive `0018_provisioned_restaurant_access.sql` once with single migration ownership. Existing records remain. Validate schema and no duplicate tenant association.
4. **Render backend:** configure a manual-only free/approved service from `main`, Node 22 and pnpm 10.20, HTTPS service origin, Neon connection, secure random Better Auth secret, exact trusted origins, verified production email provider/sender, accessible callback strategy, `MEDIA_LOCAL_DIR` durable storage, and health check `/api/health/ready`. Do not upload secret values to GitHub. On a failing health check, do not release clients.
5. **Web:** keep local Next `pnpm dev:web` at `D:\projects\restaurant`, **Netlify unchanged**. Browser authentication must use a same-origin preview API proxy or a verified secure cookie/cross-origin development policy. Do not claim local-to-Render browser auth works until tested.
6. **Android:** after Render verified, link Expo account/project in `apps/mobile`, configure `expo-updates`, EAS project ID/URL, a matching preview runtime and environment with `EXPO_PUBLIC_API_URL` = real Render HTTPS; create standalone preview APK if no existing compatible one, install and verify. Subsequent compatible changes use `eas update --channel preview --platform android --environment preview`, not another APK.
7. **Operator signoff:** verify real restaurant staff, device/table/QR/kitchen, finance, HTTPS production email, rollback and Stage GO/HOLD. No automatic production approval.

**No user passwords or private credentials are stored in this document.**
