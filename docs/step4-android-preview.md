# Step 4 — Android preview APK (DineFlow Waiter)

This project uses the already linked Expo account `alisina137`, EAS project
`4175e521-e007-4ee0-814a-5715d8ed5b32`, and Android package
`com.dineflow.waiter`. The API URL is a public address and is not a secret.

## Local preflight (PowerShell)

From `D:\\projects\\restaurant`:

```powershell
git status --short apps/mobile/app.json
git pull --ff-only origin main
pnpm install
node --test scripts/verify-step4-eas.test.mjs
pnpm --filter @dineflow/mobile typecheck
```

If local `apps/mobile/app.json` edits prevent the pull, save a copy *outside*
the repository and review the differences before restoring the tracked file;
do not force-pull or discard unreviewed changes.

## Expo environment and APK build

Run in `D:\\projects\\restaurant\\apps\\mobile`:

```powershell
npx eas-cli@28.1.1 whoami
npx eas-cli@28.1.1 env:list --environment preview
npx eas-cli@28.1.1 build --platform android --profile preview
```

The APK build profile embeds `EXPO_PUBLIC_API_URL=https://dineflow-api-npd2.onrender.com`
and sets the `preview` update channel. If the preview EAS environment does not
already have `EXPO_PUBLIC_API_URL`, create it from the Expo dashboard or with
the EAS CLI, as that environment is separately used by OTA publishing.

The first build may prompt for Android signing credentials; generate/retain
them in the existing Expo EAS account. Do not add them to GitHub.

This repository currently has no committed `pnpm-lock.yaml`. The initial
preview profile pins pnpm 10.20.0 and allows a non-frozen installation. For
reproducible future builds, generate and review a pnpm lockfile and commit it
as a separate verified change once the environment is stable.

## EAS Update after the APK is installed

For changes that do **not** modify native modules, app config, or the native
runtime, from `apps/mobile`:

```powershell
npx eas-cli@28.1.1 update --channel preview --platform android --environment preview --message "DineFlow Waiter preview"
```

Verify the update is published to the matching `preview` branch and
runtime `0.1.0`; open the installed app again to download an applicable OTA
update. Native dependency additions or runtime changes still require a new
build. EAS Update will never modify the server code running on Render.

## Device smoke acceptance

- Install the APK and launch it with Wi-Fi/mobile data connected.
- Confirm the sign-in form loads in Dari, Pashto and English.
- Confirm the restaurant code is required and a wrong code is rejected.
- Test only with a provisioned **waiter** account for that restaurant, not
  with the platform administrator account.
- Verify first-login credential activation and sign-in with new credentials.
- Verify floor, order, notification and logout flows using a designated test
  restaurant; do not modify active production restaurant operations.
- Confirm the app uses the production HTTPS API (no device localhost).
- Confirm a compatible `preview` EAS Update is installed after relaunch.
- Verify password-reset links only after a public web frontend URL is configured.
