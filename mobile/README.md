# GOfinancial — mobile app

The Android (and later iOS) version of GOfinancial, built with React Native and Expo. The web app in the repository root keeps working as it is.

## Run it

```bash
cd mobile
npm install
npx expo start
```

Then press `a` to open an Android emulator, or scan the QR code with the Expo Go app on your phone.

## Try it on iPhone (web preview)

Every push to `main` publishes the app to **https://themeed9.github.io/GOfinancialBuild/** (workflow `web-preview.yml`). Open it in Safari and use **Share → Add to Home Screen** to launch it like an app. Entries are saved in that browser only. One-time setup: repo **Settings → Pages → Source: GitHub Actions**.

### Vercel (alternative host)

`vercel.json` is ready. In Vercel: **Add New → Project → import GOfinancialBuild**, set **Root Directory** to `mobile`, keep the settings from `vercel.json`, add the `EXPO_PUBLIC_FIREBASE_*` values under Environment Variables if you have them, and **Deploy**. Every push to `main` then redeploys.

## Checks

```bash
npm run typecheck   # TypeScript
npx expo lint       # ESLint
npm run test:run    # Vitest (core logic)
```

## How the budget works

The budget is a running account, not a counter that resets every week:

- Each week (or month), your budget amount is added to the account.
- Each expense is taken out of it.
- Whatever is left over, or overspent, carries into the next week.

So the dashboard can show both "this week: ₦10,000 + ₦4,000 carried over" and your overall balance. Changing the budget only affects the current period onwards; past weeks keep the amount that applied then. The logic is in `src/core/budget/` and covered by `src/__tests__/ledger.test.ts`.

## Counting users (Firebase, optional)

The app registers an **anonymous** user when someone finishes the username step and records one "opened today" per user per day. Without Firebase config it simply skips this.

1. Create a project at console.firebase.google.com (the free Spark plan is enough).
2. **Authentication → Sign-in method → Anonymous → Enable.** (Enable **Email/Password** too, for the hidden account screens.)
3. **Firestore Database → Create database**, then paste `firebase/firestore.rules` into the Rules tab and publish.
4. **Project settings → Your apps → Web app (</>)**: copy `apiKey`, `authDomain`, `projectId`, `appId` into `mobile/.env.local` (see `.env.example`) and as GitHub repository **variables** with the same names, for the Android test build.

Where to read the numbers:
- **Registered users:** Authentication → Users.
- **Daily active users:** Firestore → `dailyActive` → a day → number of documents in `users`.

## Design tokens

Colours, type and spacing come from `../tokens`, shared with the web app. After editing them:

```bash
npm run generate-theme
```

## Releasing

### Test builds (APK for testers)

Every push to `main` that touches `mobile/` builds an APK and publishes it as a GitHub release. Stable link to the newest one:
https://github.com/themeed9/GOfinancialBuild/releases/latest/download/GOfinancial-test.apk

It is signed with a shared test key: fine for testers, not accepted by Google Play.

### Play Store release (signed .aab)

**Once: make an upload key.** On any computer with Java (it comes with Android Studio), run:

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore gofinancial-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Choose a strong password when asked. **Keep `gofinancial-upload.jks` and the password somewhere safe (password manager plus a backup). Never commit it.** With Play App Signing (the default for new apps) Google holds the real app signing key, and a lost upload key can be reset through Play Console support.

Base64-encode the key file so it fits in a GitHub secret:

- macOS / Linux: `base64 -i gofinancial-upload.jks | pbcopy` (macOS) or `base64 -w0 gofinancial-upload.jks` (Linux)
- Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("gofinancial-upload.jks")) | Set-Clipboard`

In GitHub: **Settings → Secrets and variables → Actions → New repository secret**, add:

| Secret | Value |
| --- | --- |
| `ANDROID_UPLOAD_KEYSTORE_BASE64` | the base64 text |
| `ANDROID_UPLOAD_KEYSTORE_PASSWORD` | the keystore password |
| `ANDROID_UPLOAD_KEY_ALIAS` | `upload` |
| `ANDROID_UPLOAD_KEY_PASSWORD` | the key password (same as the keystore password unless you set a different one) |

**Each release:**

1. Bump `version` in `app.json` when you want a new version name in the store (e.g. `1.0.1`). The version code goes up automatically on every build.
2. GitHub → **Actions → Play Store build → Run workflow**.
3. When it finishes, download the `.aab` from the run's **Artifacts** and upload it in Play Console (start with **Testing → Internal** or **Closed testing**).

New personal Play developer accounts must run a closed test with at least 12 testers for 14 days before releasing to production.

App icon, adaptive icon and splash are made from `assets/images/logo.svg` (the GOfinancial mark). Before the first Play Store release, confirm the app ID `app.gofinancial` in `app.json`. It cannot be changed after the app is published.

EAS cloud builds (`npx eas-cli@latest build --platform android`) remain an alternative if you set up an Expo account.
