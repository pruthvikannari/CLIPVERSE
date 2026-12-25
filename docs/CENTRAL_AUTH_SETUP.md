# CLIPVERSE — Central Login & Workspace Database Setup

> **Audience**: the CLIPVERSE owner (one-time platform setup) and end users (per-account setup).
> **Goal**: users log into CLIPVERSE with no invite and no terminal, then create their own
>      database from the CLIPVERSE template and have their URL/key remembered across devices.

This document covers exactly two projects:

| Plane | Whose project | What it holds |
| --- | --- | --- |
| **Central control plane** | CLIPVERSE's own Supabase project | User accounts (email, Google, GitHub, guest), and each user's **encrypted** workspace URL + anon key |
| **User workspace** | The database each user creates | Only that user's CLIPVERSE data: profiles, video sources, jobs, clips, publishing, analytics |

The central project also carries the full CLIPVERSE schema (`0001`–`0006`), so a deployment
that prefers a single shared database keeps working unchanged.

---

## Part 1 — Create the central Supabase project (owner, one-time)

1. Open <https://supabase.com/dashboard/new/_> and create a project (for example `clipverse`).
   Save the database password.
2. Copy the **Project URL** and **anon public key** from **Project Settings → API**.
3. Note the **project ref** — the `<ref>` in `https://<ref>.supabase.co`.

### 1.1 Add the three GitHub secrets the automation needs

**GitHub → Settings → Secrets and variables → Actions → New repository secret**

| Secret | Where to get it |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | <https://supabase.com/dashboard/account/tokens> → *Generate new token* |
| `SUPABASE_PROJECT_REF` | The `<ref>` from step 3 |
| `SUPABASE_DB_PASSWORD` | The database password saved in step 1 |

### 1.2 Apply the schema (no terminal)

**Actions → "Apply Supabase migrations" → Run workflow.**

This runs `supabase db push`, which applies `supabase/migrations/0001` … `0007`, including
`0007_central_control_plane.sql` — the encrypted credential vault
(`public.user_database_credentials`, RLS: owner-only read/delete, writes restricted to the
service role in Edge Functions).

> Alternative without Actions: Supabase **SQL Editor** → paste each file in
> `supabase/migrations/` in numeric order → **Run**. Files are idempotent.

### 1.3 The Edge Function secret (`ENCRYPTION_KEY`)

`ENCRYPTION_KEY` encrypts every saved anon key and workspace password (AES-256-GCM).
**Never change it after users save credentials** — a new value makes existing rows
undecryptable.

The deploy workflow creates it for you: if the project has no `ENCRYPTION_KEY`, it generates
48 random characters and stores them in the project's Edge Function secrets. The value is never
written to the repository or to the workflow log. If you prefer to own the value, add it before
deploying:

**Supabase → Project Settings → Edge Functions → Secrets → Add new secret**

| Name | Value |
| --- | --- |
| `ENCRYPTION_KEY` | 32+ random characters |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected by Supabase automatically; do not
add them yourself.

### 1.4 Deploy the Edge Functions (no terminal)

The functions deploy automatically on every push that touches `supabase/functions/` or
`supabase/config.toml`. To deploy on demand: **Actions → "Deploy Supabase Edge Functions" → Run
workflow** (leave the input blank to deploy every function).

Functions used by this system:

| Function | Purpose |
| --- | --- |
| `store-user-db` | `get` / `upsert` / `delete` the caller's encrypted workspace credentials |
| `provision-user-db` | `auto_provision` runs the template through the Supabase Management API with a transient `sbp_` PAT (never stored); `verify` checks the required tables |
| `auth-email-guard` | 10 authentication emails per recipient per rolling 24 h (SHA-256 hashed) |
| `invite-user`, `manage-secrets`, `oauth-connect`, `admin-user-actions` | existing admin/vault/provider actions |

### 1.5 Enable sign-up methods

**Authentication → Sign In / Providers**

1. **Email**: enabled. Turn on *Confirm email* only after you add custom SMTP
   (the built-in sender is heavily rate limited — see `docs/SUPABASE_FREE_PLAN_SETUP.md`).
2. **Anonymous sign-ins**: enabled, so "Continue as guest" works.
3. **Manual Linking**: enabled under **Authentication → Providers → Manual Linking** (or Authentication → Settings), so a guest can bind Google or GitHub from **Settings → Account** and keep the same workspace.
4. **Google / GitHub** (optional):
   - Provider enabled, Client ID + Secret pasted from the provider console.
   - Provider callback URL: `https://<ref>.supabase.co/auth/v1/callback`.

### 1.6 Allow the app to come back after sign-in

**Authentication → URL Configuration**

| Setting | Value |
| --- | --- |
| Site URL | Your web deployment, e.g. `https://clipverse.app` |
| Redirect URLs | `clipverse://auth-callback` (Android APK), `http://localhost:5173` (web dev), your production web origin |

`clipverse://auth-callback` is required for Google/GitHub login inside the APK. Without it the
browser cannot hand control back to the app and the login screen reports a redirect error.

---

## Part 2 — Point the app build at the central project

**GitHub → Settings → Secrets and variables → Actions**

| Secret | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | The **anon public** key (never `service_role`) |

Legacy names `SUPABASE_URL` / `SUPABASE_ANON_KEY` are also accepted by the workflows.

Then **Actions → "Build Android Debug APK" → Run workflow**, and download
`CLIPVERSE-debug-v<version>.apk` from **Releases → debug-latest**.

> Never put a `service_role` key in an APK. Everything privileged runs in Edge Functions.

---

## Part 3 — What a user does (per account)

1. **Sign in** with email, Google, GitHub, or guest. No invite, no setup screen.
2. Create their own Supabase project at <https://supabase.com/dashboard/new/_>.
3. Open **Connections → Workspace Database**:
   - Paste the project URL and anon key → **Save DB Credentials**.
     The anon key is AES-256-GCM encrypted and stored in
     `user_database_credentials`, linked to their account.
   - Create the tables either way:
     - **One-tap template install** — paste a Supabase Personal Access Token (`sbp_…`,
       created at <https://supabase.com/dashboard/account/tokens>) and press
       **Auto-Create All Tables Now**. The token is used for that one request and is never stored.
     - **Copy Template SQL → Open SQL Editor** — the template is ~58 KB, far too large for a
       URL (Android drops big intents), so the app copies it to the clipboard and opens the plain
       SQL Editor. Paste into a new query, press **Run**, then come back and press
       **Verify Tables**. The **Template file** link serves the same SQL if the clipboard is blocked.
   - Press **Verify Tables** to confirm every required table responds.
   - **Link the app**: the workspace password is pre-generated; press **Link this app to my database**.
     CLIPVERSE creates that account inside the user's project (or signs in if it exists) and keeps the
     password encrypted in the central vault, so every later sign-in works without typing anything.
     The project must have **Confirm email** switched off in *Authentication → Providers → Email*;
     otherwise the panel explains exactly what to change and retries on the next launch.
4. On another phone, only step 1 is needed: the saved URL and workspace account are restored from the
   central vault after login — the user never re-types credentials.
5. Optional **experimental** switch **Route app data to my database** moves sources, jobs and clips to
   the user's project. Publishing rows, analytics and engine settings stay on CLIPVERSE's project, and
   the cloud worker still polls there, so the switch is off by default until the worker supports
   per-user databases (Phase 16).

---

## Security rules

- Encrypted credentials live only in the central project; the template database contains no
  credential tables.
- The central vault stores **no** service-role keys. Users supply their own project's anon key
  only.
- `ENCRYPTION_KEY` stays in Edge Function secrets; rotating it invalidates stored keys.
- Every Edge Function authenticates the caller and scopes rows by `central_user_id`.
- `.env`, keystores, and PATs never enter git or the APK.

---

## Known limitation (next phase)

Central login, the encrypted credential vault, template provisioning and cross-device restore are
implemented, and the app can now sign into the user's own project (`0008`, `apps/web/src/lib/workspace.ts`).
Two pieces of the data plane are still incomplete:

1. **Worker**: the 24/7 worker polls CLIPVERSE's project only, so jobs created in a user's project are
   not processed yet. The experimental "Route app data to my database" switch therefore defaults to off.
2. **Publishing/analytics**: `social_accounts`, `publishing_jobs`, `clip_analytics` and engine settings
   stay on the central project until OAuth publishing runs against per-user databases.

Both are tracked under Phase 16 in `docs/ROADMAP.md`.

---

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| "provider is not enabled" | Enable Google/GitHub under Authentication → Sign In / Providers |
| "redirect_uri_mismatch" / no return to app | Add `clipverse://auth-callback` and the web origin under URL Configuration |
| "Server ENCRYPTION_KEY is not configured" | Run **Deploy Supabase Edge Functions** — it generates and stores the key when missing, then redeploys |
| "Save your target Supabase URL and Anon Key first" | Credentials missing — save them before provisioning |
| Management API error 401 | The PAT is wrong/expired; generate a new `sbp_` token |
| "Missing tables in target database: …" | Template not run yet — Copy Template SQL, paste it in the SQL Editor and Run (or use one-tap install) |
| Rate-limit message after 10 emails | Expected: 10 auth emails per recipient per 24 h |
