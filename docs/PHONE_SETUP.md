# CLIPVERSE — Phone-Friendly Setup & Cloud Cost Guide

This guide is designed so you can set up, deploy, and operate **CLIPVERSE** completely from your Android phone without needing a PC.

> **Free-plan users:** read [`SUPABASE_FREE_PLAN_SETUP.md`](./SUPABASE_FREE_PLAN_SETUP.md) alongside this page. It documents the exact quotas, what the app does to stay inside them, how uploads are rejected before the 1 GB limit, how the keep-alive workflow stops the project from pausing, and how the weekly backup replaces the missing Pro backups.

---

## 1. Create Your Free Cloud Backend (Supabase)

1. Open [supabase.com](https://supabase.com) in your mobile browser and create a new project named `clipverse`.
2. **Fastest path:** open [`supabase/templates/user_workspace_template.sql`](../supabase/templates/user_workspace_template.sql) (raw copy on GitHub: [raw template](https://raw.githubusercontent.com/pruthvikannari/CLIPVERSE/develop/supabase/templates/user_workspace_template.sql)), paste it into **SQL Editor → New Query**, press **Run**, and the whole schema exists — no migration-by-migration loop. The numbered steps below are the manual alternative. [Central setup guide](./CENTRAL_AUTH_SETUP.md) covers the credential vault and the in-app one-tap install.
2. Open **SQL Editor → New Query**, paste the contents of `supabase/migrations/0001_initial_schema.sql`, and run it.
3. New query: paste `supabase/migrations/0002_public_access_and_admin_controls.sql` and run it. **Required** — it adds public-signup safety, account revocation and the usage reports.
4. New query: paste `supabase/migrations/0003_free_plan_guardrails.sql` and run it. **Required on the Free plan** — it adds storage quotas, media retention and the storage report.
5. New query: paste `supabase/migrations/0004_account_connections.sql` and run it. It adds `user_connections` (the Supabase project URL + anon key attached to each account, owner-only through RLS).
6. New query: paste `supabase/migrations/0005_gameplay_and_performance_scoring.sql` and run it last. It adds gaming/general processing mode, optional game titles, and the 0–100 post-publish performance score.
6. **Turn on the sign-in methods you want.** The login screen always shows Google, GitHub and guest, and explains what to enable if a provider is off. In **Authentication → Providers**: enable **Email** (and **Allow new users to sign up**), add your Google and GitHub OAuth client IDs, and enable **Anonymous sign-ins** for guest mode. Then add the redirect URLs in **Authentication → URL Configuration** — your web origin plus `clipverse://auth-callback` for the APK. Full click-by-click steps: [free-plan guide section 4](./SUPABASE_FREE_PLAN_SETUP.md#4-enable-google-github-and-guest-sign-in).
7. Create your first account with whichever option you enabled. In a fresh project the **first user automatically becomes Admin, exactly once** (all later users are Creators).
8. **Watch stats from a second phone**: sign in on the first phone → **Users & Usage** → tap the shield icon on any user → **Make admin**. That account can then sign in on another phone and see the same platform stats and processing state. The shield also demotes again; the last active admin can never be removed.
9. Leave **Confirm email** off (or configure custom SMTP — the built-in sender is rate limited) if you want Google/GitHub/guest users to start instantly; email signups otherwise need confirmation. See the free-plan guide.
10. Deploy the Edge Functions and set their secrets:
   - `supabase functions deploy invite-user manage-secrets oauth-connect admin-user-actions`
   - `ENCRYPTION_KEY`: a random 32+ character string (used to encrypt saved API keys in `service_credentials`).
   - `SUPABASE_SERVICE_ROLE_KEY`: automatically available inside Supabase Edge Functions.

> **Security note**: role assignment is done server-side only. The signup trigger ignores any `role` value supplied by the client, so nobody can self-promote to Admin by crafting the signup request. The first-admin promotion is a one-shot marker in `platform_settings`, so deleting users cannot re-arm it.

> 📺 **Video walkthrough (23 s):** [finding the Supabase URL and anon key with the in-app Setup Assistant](https://github.com/pruthvikannari/CLIPVERSE/releases/download/demo-latest/clipverse-setup-assistant.mp4). It is a real recording of the built app, not a mock-up.

---

## 2. Connect GitHub & Build Your Android APK in the Cloud

Because Android phones do not have enough disk/RAM for Android Studio + Gradle builds, GitHub Actions builds the APK for you in the cloud:

1. Create or connect your private GitHub repository (`clipverse`) and push this codebase (`main` and `develop` branches).
2. In GitHub **Settings → Secrets and variables → Actions**, add:
   - `SUPABASE_URL` (optional at build time — can also be entered directly inside the app's Setup screen)
   - `SUPABASE_ANON_KEY` (optional at build time)
   - Debug APK signing (so builds can update each other in place): `ANDROID_DEBUG_KEYSTORE_BASE64` (base64 of a `.keystore`/`.jks`), `ANDROID_DEBUG_KEY_ALIAS`, `ANDROID_DEBUG_KEY_PASSWORD`, `ANDROID_DEBUG_STORE_PASSWORD`
   - For signed **Release APKs** only:
     - `ANDROID_KEYSTORE_BASE64`
     - `ANDROID_KEY_ALIAS`
     - `ANDROID_KEY_PASSWORD`
     - `ANDROID_STORE_PASSWORD`
3. Open the **Actions** tab on GitHub → run **Build Android Debug APK**.
4. Once green, open **Releases → debug-latest** on GitHub from your phone browser and tap `CLIPVERSE-debug-v<version>.apk`.

> **"App not installed"?** Android only updates an app when the new APK is signed with the same key and has a higher `versionCode`. The workflow logs the APK certificate (`apksigner verify --print-certs`) and the release notes list the APK's SHA-256. Download the `.apk` asset directly — do not install it from inside the workflow-artifact ZIP, because the package installer cannot read a file that only exists inside an unzipped archive. If the phone still holds a build signed with an older key, uninstall CLIPVERSE once and install again; after that, updates work in place. Also allow **Install unknown apps** for your browser or file manager.

> **Push notifications are off by default.** The Android build has no `google-services.json`, and calling `PushNotifications.register()` without Firebase config throws `Default FirebaseApp is not initialized`, which Android surfaces as an app crash. Registration is therefore gated by `VITE_PUSH_ENABLED` (default `false`). To enable push later: add your Firebase `google-services.json` to the Android project in CI, apply the `com.google.gms.google-services` Gradle plugin, and set a `VITE_PUSH_ENABLED=true` repository secret.

---

## 3. Deploy the 24/7 Cloud Worker (`services/worker`)

Your Android phone is only the control centre. To keep clipping & publishing 24/7 when your phone is turned off:

1. Deploy `services/worker/Dockerfile` on **Railway**, **Fly.io**, or a small **VPS** (minimum 1–2 vCPU, 1–2 GB RAM recommended for FFmpeg).
2. Set these environment variables in your worker host (never commit them):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ENCRYPTION_KEY` (must match the `ENCRYPTION_KEY` in Supabase Edge Functions)
   - `PORT=3002`
   - Optional: `FCM_SERVER_KEY` (for Android push notifications)
3. Verify the worker is healthy at `https://<your-worker-url>/health`.

---

## 4. Connect API Keys from Inside the Android App

1. Open **CLIPVERSE** on your phone and sign in as Admin.
2. Open **Connections** from the sidebar.
3. Tap the **AI Help (✨)** button beside any field (`OpenAI API Key`, `YouTube OAuth`, `TikTok`, `Meta`, `Cloud Worker URL`) for step-by-step instructions, required permissions, and a direct link to official docs.
4. Save and tap **Test Connection** to verify each service.
5. AI keys (OpenAI for Whisper + GPT-4o, optional Claude/Deepgram) go in **Connections → AI & Transcription Providers** — never in the APK or GitHub secrets. Full walkthrough: [docs/AI_KEYS_SETUP.md](AI_KEYS_SETUP.md).

---

## 5. Realistic Cloud Cost Breakdown (Low Initial Cost)

CLIPVERSE is engineered for minimal initial cost without relying on unrealistic "unlimited free" promises:

| Component | Free / Starter Tier | Paid Scale Estimate |
| --- | --- | --- |
| **GitHub Actions (APK Builds)** | Free for public repos; 2,000 mins/month free on private repos | ~$0.008/min beyond free quota |
| **Supabase (DB, Auth, Storage, Edge)** | Free tier: 500 MB DB, 1 GB storage, 50K MAU | Pro: ~$25/month when scaling |
| **Cloud Worker (FFmpeg + Node)** | Fly.io / Railway starter credits (~$5/mo) | ~$5–$15/month (2 vCPU / 2 GB RAM) |
| **OpenAI (Whisper + GPT-4o-mini)** | Pay-as-you-go | ~$0.006/min audio (Whisper) + pennies per transcript |

> **Safeguard**: Paid services and APIs are never activated automatically. Configure monthly spending limits in `system_config` and your provider dashboards.
