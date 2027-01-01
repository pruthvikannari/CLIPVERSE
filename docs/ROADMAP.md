# CLIPVERSE — Development Roadmap & Status Matrix

This roadmap tracks the milestones, technical deliverables, and honest verification status of **CLIPVERSE** — the 24/7 AI-Powered Autonomous Clipping & Social Media Publishing Platform.

---

## Status Legend
- **Implemented (Static Validated)**: Code/migrations/workflows written and syntax-checked; awaiting cloud CI execution.
- **Awaiting Credentials / Deployment**: Ready to run once owner provides Supabase / AI / OAuth / Signing secrets.
- **Blocked by External Provider**: External provider API unavailable or unverified (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`).
- **Not Yet Implemented**: Pending future phase.

---

## Phase Overview

| Phase | Milestone | Status |
| --- | --- | --- |
| Phase 0 | Repository Governance, `AGENTS.md` & Session Handover Protocol | Implemented |
| Phase 1 | Monorepo Scaffolding (`pnpm` + `Turborepo` + `packages/shared`) | Implemented |
| Phase 2 | Android-Compatible React + Vite + Capacitor App (14 Screens + Connections Manager) | Implemented (Awaiting Cloud Build) |
| Phase 3 | Supabase PostgreSQL Schema, Auth, Storage & Edge Functions | Implemented (Awaiting Supabase Deployment) |
| Phase 4 | Admin & Creator RBAC + PostgreSQL RLS + Audit Logs | Implemented — public signup, revocation, usage reporting (Phase 11) |
| Phase 5 | Modular Clipping Engine Adapters (`Native`, `OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`) | Implemented (External APIs Blocked/Unverified) |
| Phase 6 | 24/7 Cloud Video Processing Worker, Discovery, Retries & `Dockerfile` | Implemented (Awaiting Cloud Worker Host) |
| Phase 7 | Social Publishing Adapters (`YouTube Shorts`, `TikTok`, `Instagram Reels`, `Facebook Reels`) | Implemented (Awaiting OAuth App Approvals) |
| Phase 8 | Analytics Views, Notifications Center & FCM Push Integration | Implemented (Awaiting Live Data & FCM) |
| Phase 9 | GitHub Actions CI, Debug APK & Signed Release APK Workflows | Implemented & Executed on `develop` (Debug APK published) |
| Phase 10 | Live Cloud Testing, Gradle APK Verification & GitHub Release Delivery | In Progress — Debug APK verified; Release APK awaiting signing secrets |
| Phase 11 | Public Launch: self-signup, admin revocation, per-user usage, in-app setup assistant | Implemented (Awaiting Supabase secrets to enable in a live APK) |
| Phase 12 | Lime-on-black redesign + Supabase Free-plan guardrails + admin promotion | Implemented — 0003, retention worker, keep-alive/backup workflows, admin role grant |
| Phase 13 | Google/GitHub/guest accounts, per-account credentials, in-app update checker | Implemented — 0004, OAuth deep link, account panel, guest identity binding, `debug-latest` release check |
| Phase 14 | Independent CLIPVERSE gameplay engine and post-publish scoring | Implemented in code — 0005, gaming mode, public URL ingestion, analytics sync; live migration/provider verification pending |
| Phase 15 | Auth hardening + Central Auth & DB Credential Vault + Zero-CLI DB Template | Implemented — provider errors, email redirects, error boundary, forgot password, resend, rate limits; central auth, encrypted credential vault, auto-provision Edge Functions, workspace template SQL |
| Phase 16 | Workspace data plane (run queries against each user's own project) + multi-device sync: QR transfer and encrypted backup import/export | **Partially implemented** — data-plane switch done, worker/QR/backup pending |
| Phase 17 | Design-system consistency + skeleton loading states | Implemented — shared primitives, all data screens converted |
| Phase 18 | Dashboard visual refresh, assistant navigation, unified branding, hidden workspace identifiers & guest account binding | Implemented — local type-check, 90 tests, web build pass; live Supabase linking and APK test pending |
| Phase 19 | Legal compliance system: Privacy Policy & Terms, versioned consent ledger, mandatory acceptance gates, legal update popup with change summaries/links, Settings → Legal & Privacy center, data export & self-service account deletion | Deployed & live-verified; update popup implemented — migration `0011` + `account-privacy` function + 12 legal tests (102 web tests total) |

---

## Detailed Deliverable Matrix

### 1. Repository & Governance
- [x] `AGENTS.md` (including Section 10: Session Handover Protocol)
- [x] `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.editorconfig`, `.gitignore`
- [x] `LICENSE` (MIT) and `ACCESSIBILITY.md` (contrast data, gaps, verification steps)
- [x] Stack/architecture/env docs reconciled with the implementation (no Next.js/Redis/S3 claims, real `.env` keys)
- [x] `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT.md`, `docs/PHONE_SETUP.md`, `docs/SESSION_HANDOVER.md`, `CHANGELOG.md`

### 2. Android Mobile Control Center (`apps/web`)
- [x] Lime-on-black design system: `#C6F63C` accent, near-black surfaces, `Inter Tight` display type, pill controls, glowing cards (`tailwind.config.js`, `index.css`)
- [x] Responsive mobile-first navigation: desktop sidebar + mobile bottom tab bar with an "All sections" sheet (`AppShell.tsx`)
- [x] All 13 primary screens + Setup & Login + AI-Assisted Connections Manager (`ConnectionsPage.tsx`)
- [x] Capacitor 7 config (`capacitor.config.json`) + native StatusBar, Network offline banner, Push Registration (`src/lib/capacitor.ts`)
- [x] Cloud Vite build + Capacitor sync + Gradle APK artifact verification (GitHub Actions, green)
- [x] Native Android overlay source-controlled in `apps/web/native/android/` (dark theme applied at build time)

### 3. Backend & Security (`supabase/`)
- [x] `0001_initial_schema.sql`: 16 tables, first-admin trigger, role-escalation guard, RLS policies, private storage bucket
- [x] `0002_public_access_and_admin_controls.sql`: server-side-only role assignment, one-shot admin bootstrap, revocation + audit trail, `admin_user_usage()` / `admin_platform_totals()`
- [x] `supabase/config.toml`: public signup enabled (flip to `false` for an invite-only deployment)
- [x] Edge Functions: `invite-user`, `manage-secrets` (AES-256-GCM vault + connection tester), `oauth-connect`, `admin-user-actions`
- [ ] Apply migrations & deploy Edge Functions to live Supabase project (awaiting owner Supabase credentials)

### 3b. Public Launch & Admin Controls (Phase 11)
- [x] Creator self-signup with email-confirmation handling (`LoginPage` Create Account tab)
- [x] Admin revoke/restore access (`UserManagementPage` + RLS + optional auth-level ban)
- [x] Per-user usage: clips generated, jobs, published, platform breakdown (no account identities)
- [x] Admin promotion: an active admin can grant/revoke admin for another user from **Users & Usage**, so platform stats can be viewed from a second phone (audited, last-admin guard)
- [x] "Access revoked" screen; profile re-checked when the app returns to the foreground
- [x] In-app Setup Assistant chatbot, restricted to CLIPVERSE setup/troubleshooting (allowlist knowledge base, no LLM, no API key)
- [ ] Live end-to-end test with a real Supabase project and two accounts

### 3d. Accounts & In-App Updates (Phase 13)
- [x] Login/signup offers **Google**, **GitHub**, **guest** and email & password in both modes (`LoginPage.tsx`)
- [x] `AuthContext`: `signInWithProvider`, `linkWithProvider`, `continueAsGuest`, `authProvider`, `isGuest`, friendly provider errors (`lib/authErrors.ts`)
- [x] Android OAuth through `@capacitor/browser` + `clipverse://auth-callback` deep link (manifest patched in CI), web through PKCE redirect (`detectSessionInUrl`)
- [x] `supabase/migrations/0004_account_connections.sql`: `user_connections` (owner-only RLS, https/length checks) and OAuth/guest-aware `handle_new_user()`
- [x] Guest account binding: Settings → **Account → Bind this guest account** links Google or GitHub with `supabase.auth.linkIdentity` on web (PKCE redirect) and Android (`clipverse://auth-callback` deep link); keeps the same user id, workspace credentials, clips and settings, syncs the guest profile email/name/avatar from the provider, and preserves the guest's workspace session across reloads
- [x] Actionable linking errors: disabled Manual Linking and identities already linked to another account are explained in Settings → Account, including web/deep-link callback errors (`readAuthRedirectError`)
- [x] Settings → **Account**: provider/role badges, credential sync status, **Bind this guest account** for guests, **Switch account**, **Sign out** with confirmation; workspace identifiers and anon keys are hidden
- [x] In-app update checker: baked version/commit/time, public GitHub release fetch, 6-hour auto-check, foreground re-check, dismissible banner on web, **Settings → App updates** with manual check and APK link
- [x] Forced Android update gate (2027-01-01, v0.2.7): outdated Android builds get a non-dismissible **Update required** screen (latest APK download, Check again, Exit app, hardware-back exit, persisted cached release, app shell blocked until installed); `debug-latest` prunes older APK assets after publishing; download links/openers always use the newest semver APK; tests added (web 106 tests); merged PR #8 (`98ef390`), Android workflow `53153304852` published only `CLIPVERSE-debug-v0.2.7.apk`, production bundle `index-BMdby6j8.js` verified
- [ ] Install `v0.2.7` on an Android device and verify the forced lock screen once a newer version is published
- [x] Android workflow: `versionCode` from run number, release body with commit SHA, deep-link intent filter
- [x] Versioned APK filenames: `CLIPVERSE-debug-v<version>.apk`, `CLIPVERSE-demo-v<version>.apk`, and `CLIPVERSE-release-v<version>.apk` (root `package.json` is the version source; demo APK naming is reserved for a future demo APK workflow)
- [x] Unit tests for release parsing/comparison and error mapping (`pnpm --filter @clipverse/web test`)
- [ ] Live OAuth/guest, guest→Google/GitHub linking and update-prompt test on a device against a real Supabase project (requires **Manual Linking** enabled in Supabase Auth settings)

### 3e. Gameplay Engine & Scoring (Phase 14)
- [x] Gaming/general job mode with optional game title and gameplay-focused highlight guidance
- [x] Public URL ingestion through `yt-dlp` with direct-video content-type validation and no DRM/auth bypass
- [x] Post-publish analytics baseline and periodic YouTube/TikTok/Meta metric adapters
- [x] `0005_gameplay_and_performance_scoring.sql`: bounded 0–100 performance score recalculated by analytics triggers
- [x] Clips Library displays post-publish performance score
- [ ] Apply migration 0005 to every customer-owned Supabase project
- [ ] Live test with gameplay videos and real social analytics from target platforms

### 3c. Supabase Free-plan Compliance (Phase 12)
- [x] `0003_free_plan_guardrails.sql`: 50 MB/file bucket cap + MIME allowlist, per-user and global storage quotas, `admin_storage_usage()`, retention columns, `housekeeping()`
- [x] Worker retention sweep (15 min) + DB housekeeping (hourly); media deleted, analytics rows kept
- [x] Storage meter and per-user `storage_bytes` in **Users & Usage**
- [x] `.github/workflows/supabase-keepalive.yml` (daily REST ping) and `.github/workflows/supabase-backup.yml` (weekly `pg_dump` artifact)
- [x] `docs/SUPABASE_FREE_PLAN_SETUP.md` and phone-friendly `docs/PHONE_SETUP.md`
- [x] No paid features used anywhere: no PITR, read replicas, pg_cron, pg_net, image transformations, custom domain, log drains or branching
- [ ] Live verification against a real free-plan project (awaiting owner credentials)

### 4. Cloud Video Worker (`services/worker`)
- [x] `NativeClippingEngine`: FFmpeg audio extraction, Whisper transcription, GPT-4o highlight detection, 9:16 crop, loudnorm audio, SRT captions, watermark, thumbnail, SHA-256 deduplication
- [x] External engine adapters (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`): registered with honest `manual_only` / `unverified` guardrails
- [x] Publishers: `YouTubeShortsPublisher`, `TikTokPublisher`, `InstagramReelsPublisher`, `FacebookReelsPublisher`
- [x] 24/7 loop: atomic job locking, stale lock recovery, retry backoff, YouTube RSS discovery, `/health` HTTP endpoint, `Dockerfile`
- [x] Automated unit tests (`services/worker/src/__tests__/worker.test.ts`)
- [x] Execute Vitest suite & TypeScript build in GitHub Actions CI (green: 7/7 tests, `tsc` 5/5 packages, worker build)

### 5. GitHub CI/CD & APK Releases (`.github/workflows/`)
- [x] `ci.yml`, `android-debug.yml`, `android-release.yml`
- [x] Committed `pnpm-lock.yaml` + `allowBuilds: esbuild` so `pnpm install --frozen-lockfile` succeeds in CI
- [x] Fixed invalid YAML in `android-debug.yml` (un-indented heredoc made GitHub register 0 jobs)
- [x] `android-actions/setup-android@v4` + `actions/setup-java@v5` (v3/v4 deprecated or broken upstream)
- [x] Executed workflows on GitHub Actions; debug APK built, uploaded as artifact, and published to the `debug-latest` release
- [ ] Signed **release** APK (requires `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `ANDROID_STORE_PASSWORD` secrets)
- [ ] Optional: add ESLint so `pnpm lint` performs real work (currently no lint config exists)
- [x] Live README badges (CI, stars, forks, issues, last commit) read straight from GitHub
- [x] `demo-video.yml`: Playwright records the real Setup Assistant and publishes the MP4 + poster to `demo-latest`
- [x] APK/keep-alive workflows accept `VITE_SUPABASE_*` or legacy `SUPABASE_*` secret names

### 6. Phase 15 — Auth Hardening + Central Auth & DB Credential Vault + Zero-CLI DB Template (Completed)
- [x] Google/GitHub provider error translation: actionable messages (enable provider, add redirect URLs)
- [x] Guest sign-in error: explain how to enable Anonymous sign-ins in Supabase
- [x] Email signup: explicit `emailRedirectTo` (`clipverse://auth-callback` native, `window.location.origin` web)
- [x] Global React error boundary: friendly fallback, "Try again", "Return to sign in", version/commit display
- [x] Forgot password flow: email input → `resetPasswordForEmail` → recovery screen → `updateUser({password})` (min 8 chars)
- [x] Resend confirmation email: 60s cooldown, generic success, "already confirmed" handling
- [x] Auth email rate limit: Edge Function `auth-email-guard` + migration `0006_auth_email_rate_limits.sql` (10/rolling 24h, SHA-256 hash)
- [x] Android APK signing fix: stable debug keystore from GitHub Secrets, `versionCode` bump
- [x] Versioned APK filenames: confirm `CLIPVERSE-debug-v${VERSION}.apk` / `release-v${VERSION}.apk`
- [x] Update checker rewrite: match `CLIPVERSE-debug-v*.apk`, extract version, pick newest semver, legacy fallback
- [x] Login UI polish: clear Google/GitHub/guest/email/signup/forgot/resend, actionable errors, no raw JSON
- [x] Android post-login crash: `PushNotifications.register()` gated behind `VITE_PUSH_ENABLED` (no `google-services.json` → no Firebase call, no crash)
- [x] Sign-up UX: live password strength meter (Weak/Medium/Strong + missing rules) and rewritten helper copy
- [x] AI key guide: Setup Assistant routes API-key questions to a dedicated AI-provider topic, Clipping Engines links to Connections, `docs/AI_KEYS_SETUP.md` covers OpenAI/Claude/Deepgram + worker fallback
- [x] Whole-app assistant: knowledge base covers every screen (Discover, Sources, Jobs, Clips, Publishing, Social Accounts, Analytics, AI Intelligence, Engines, Notifications, Connections, Settings, Users), social OAuth per platform, publishing/clip/analytics troubleshooting, roles and security; `docs/APP_GUIDE.md` added; 79 tests
- [x] Documentation updates: README, PHONE_SETUP, SUPABASE_FREE_PLAN_SETUP, ARCHITECTURE, ROADMAP, CHANGELOG, .env.example
- [x] Central Auth: Central Supabase login (email/password, Google, GitHub, guest) — users log in immediately without setup screen
- [x] Encrypted Credential Vault: `user_database_credentials` table, AES-256-GCM encryption, RLS owner-only access
- [x] Edge Functions: `store-user-db` (save/encrypt/get/delete credentials), `provision-user-db` (auto-provision via Supabase Management API with one-time PAT, verify required tables)
- [x] Zero-CLI DB Template: `supabase/templates/user_workspace_template.sql` (combined idempotent migrations 0001–0006, tables, triggers, RLS, seed rows)
- [x] Template links: `lib/workspaceTemplate.ts` prefers the `?content=` prefill URL only for small SQL; the 58 KB template exceeds the Android intent limit, so `workspaceTemplateEditorUrl()` falls back to the plain SQL Editor and the UI offers **Copy Template SQL**
- [x] One-tap template install: `provision-user-db` runs the template via the Management API with a transient `sbp_` PAT
- [x] Frontend `WorkspaceDbProvisioner.tsx`: save target DB creds, one-tap install, copy template SQL + plain SQL Editor link + template file link, verify tables
- [x] Central vault in normal migration history (`0007`), excluded from the user template
- [x] `supabase-functions-deploy.yml`: deploy Edge Functions from the Actions tab (no local CLI)
- [x] Setup Assistant: APK-build topic removed; "Create database from template" topic with an inline **Copy template SQL** action plus short SQL Editor / project / API links

### 7. Phase 16 — Workspace data plane & multi-device sync (Planned)
- [x] **Workspace sign-in**: create/sign into an account inside the user's own project; password stored AES-256-GCM encrypted (`0008`, `lib/workspace.ts`)
- [x] **Data-plane switch**: `db()` routes sources, clipping jobs and clips to the workspace project (experimental, off by default)
- [ ] **Worker + publishing on per-user databases**: worker signs in with the linked workspace account (never a stored service key), publishes/analytics move over, then the switch becomes the default
- [ ] **QR code transfer**: Export connection config (Supabase URL + anon key) as QR from Settings → Account; scan on new device to auto-fill Setup
- [ ] **Encrypted backup file**: Export `clipverse-config.json` (AES-256-GCM encrypted with user passphrase) containing provider + Supabase credentials; import on new device
- [ ] **Security**: No central registry; credentials never leave user control; local-only encryption; passphrase never stored
- [ ] **UX**: Settings → Account → "Transfer to another device" → shows QR + offers encrypted file download
- [ ] **Compatibility**: Works with Google, GitHub, email, and guest (guest can bind an identity first; warn before sign-out while unbound)
### 8. Phase 17 — Design-system consistency & skeleton loading states (Completed)
- [x] Shared skeleton primitives: `components/ui/Skeleton.tsx` (`Skeleton`, `SkeletonText`, `SkeletonStatCard`, `SkeletonStatGrid`, `SkeletonList`, `SkeletonToggleRows`, `SkeletonChart`, `SkeletonCard`, `LoadingRegion`) with a fade/glow `.skeleton` animation in `index.css`; reduced motion freezes it and `LoadingRegion` announces `aria-busy`
- [x] Overview: stat cards, system status rows, chart and recent jobs paint as skeletons instead of a centred spinner
- [x] Jobs, Clips, Publishing, Sources, Social Accounts, Analytics, Notifications, Users, Engines and AI Intelligence: layout-shaped skeletons replace every page-level spinner; background refreshes no longer re-flash (Jobs, Clips)
- [x] Connections: field cards, status badges and action rows show skeletons until vault statuses load, so nothing flashes "Disconnected"
- [x] Settings: notification and automation toggles show skeleton rows until `user_settings` resolves
- [x] Notifications: `NotificationContext` exposes `isLoading`, so the empty state no longer appears before the first fetch
- [x] App boot: shell-shaped skeleton (header, hero, stats, chart, list, tab bar) replaces the pulsing "CV" spinner
- [x] AI Intelligence: removed the fabricated recommendations/statuses; the page now reports real clip counts, hook-score average, caption coverage, vault key status and insight readiness, and links to Connections instead of "Settings → Connections"
- [x] Social Accounts: OAuth warning only appears on a real failure; the info panel otherwise explains the consent flow; platform colours/labels come from one `lib/platforms.ts` map shared with Publishing
- [x] Design tokens: `ink` colour for lime-on-dark text, chart palette/tooltips centralised in `lib/chartTheme.ts` (no hardcoded hex in Overview/Analytics), raw Tailwind palette classes removed, 10px labels raised to 11px
- [x] Assistant launcher: raised above the mobile tab bar (`bottom: 5.25rem + safe-area`) instead of covering it

### 9. Phase 18 — Visual refresh, assistant navigation, unified branding & guest binding (Completed locally; live verification pending)
- [x] Monday-first dashboard charts (Monday–Sunday ordering, app-styled rounded bars) and clickable System Status rows that open their related Settings section
- [x] Hidden workspace identifiers and anon key previews in Settings → Account and `WorkspaceDbProvisioner`; guest sessions show a **Guest** badge
- [x] Unified glowing play mark for the Android launcher/adaptive foreground/splash, web/PWA icons and in-app header; black adaptive launcher background
- [x] Mobile navigation: removed the "More" tab; AI Assistant is a lime-outline nav item in the desktop sidebar and mobile "All sections" sheet with active/open glow; dialog mounted once in `AppShell`
- [x] Guest account binding to Google/GitHub in Settings → Account (`linkIdentity`), preserving the same user id/workspace/data; covers web + Android deep links, profile sync, workspace-session restore and actionable linking errors
- [x] Assistant knowledge updated (guest binding steps, Manual Linking requirement) and unit tests added (90 tests)
- [x] Docs updated: README, CHANGELOG, ARCHITECTURE, APP_GUIDE, CENTRAL_AUTH_SETUP, SUPABASE_FREE_PLAN_SETUP, ROADMAP, SESSION_HANDOVER, AGENT_WORK_LOG
- [ ] Enable **Manual Linking** in the live Supabase project and run a live guest→Google/GitHub binding test on web and device (confirm same user id, workspace, clips and reload restore)
- [ ] Merge `feature/dashboard-visual-refresh` → `develop`/`main` and build/install the APK through GitHub Actions

### 10. Phase 19 — Legal Compliance, Privacy Policy & Terms (Live; remaining optional checks)
- [x] App-specific Privacy Policy v1.0 and Terms & Conditions v1.0 (`apps/web/src/lib/legal/`) grounded in actual data flows, processors and India DPDP Act 2023 / IT Act 2000 / Consumer Protection Act 2019 context
- [x] Configurable operator placeholders via `VITE_LEGAL_*` env vars (no invented entity/address/officer)
- [x] Public unauthenticated `/privacy` and `/terms` pages + in-app legal reader modal matching the design system
- [x] Mandatory unchecked signup checkbox with clickable links and validation; blocking OAuth/guest/re-acceptance gate (`LegalAcceptanceGate`)
- [x] Legal update popup (2027-01-01): returning users with outdated accepted versions see only the changed document(s), version transition (`Version old → new`), effective date, user-facing **What changed** bullets (`changeSummary`), **Read updated …** and **Open public page** links, and **Accept update & continue**; newly added documents show a **New** badge (`pendingLegalUpdates()` tested)
- [x] `supabase/migrations/0011_legal_compliance.sql`: `legal_documents` + append-only `user_legal_consents` (RLS, unique per user/doc/version, UTC timestamp)
- [x] **Settings → Legal & Privacy** center: status, documents, About CLIPVERSE, acceptance history, privacy preferences (push notifications + update checks), Request My Data, Delete My Account (typed confirmation + disclosure), Contact Privacy Support, Report a Privacy Concern
- [x] `account-privacy` Edge Function (JWT-protected): JSON export excluding secrets; self-service deletion with last-admin guard, storage cleanup, report erasure, auth cascade, audit log and honest failures
- [x] `docs/LEGAL_COMPLIANCE.md` (architecture, consent matrix, security audit, known gaps, deployment runbook) + README/CHANGELOG/env docs
- [x] Local verification: `pnpm type-check` PASS, `pnpm test` PASS (web 102 tests + worker 7 tests), `pnpm --filter @clipverse/web build` PASS
- [x] Apply migration `0011` to the central Supabase project and deploy `account-privacy` Edge Function (verified live 2026-12-30: migration applied via workflow run `52774055619`; functions deployed via `52774015242`; `account-privacy` returns `401` without JWT)
- [x] Reconnect Vercel project from old `project-clipverse` repo to `pruthvikannari/CLIPVERSE` (2026-12-31)
- [x] Live legal pages on Vercel: `/privacy` + `/terms` HTTP 200, production bundles `index-CBmIlEsv.js` (2026-12-31 17:02 GMT) and `index-CwottvTl.js` (18:17 GMT) carry legal markers, Privacy Policy rendered (verified by owner)
- [x] Google OAuth published **In production**: `CLIPVERSE Web` client, Branding home/privacy/terms URLs + authorized domain `project-clipverse.vercel.app`, Supabase Google provider enabled, live Google sign-in succeeded; legal gate recorded `onboarding_gate` consent rows (2026-12-31 17:59:52 UTC) and Settings → Legal & Privacy showed Accepted/history
- [x] Live **Request My Data** export downloaded and validated (`clipverse-data-export-2026-12-31.json`, 2026-12-31T18:05:55.882Z; consents included, secrets excluded)
- [x] Live disposable-account privacy checks (2026-12-31): consent ledger RLS append-only (client UPDATE/DELETE 0 rows, cross-user insert denied, `signup_checkbox` + `onboarding_gate` methods recorded with DB UTC timestamps); account deletion via deployed `account-privacy` (missing/wrong confirm 400, confirmed delete removed 2 storage objects, auth user gone, export after delete 401, unauthenticated 401); deployed bundle markers for signup validation/privacy concern prefill/typed delete
- [ ] Owner inputs + legal review: confirm operator entity/address/grievance officer `VITE_LEGAL_*` values, DPDP children's age/minor consent approach (current age gate 13+ vs DPDP child <18), processor regions and jurisdiction-specific review before commercial launch; optional Google branding verification (logo/name display; chooser still displays Supabase callback host on Free plan)
- [ ] Optional browser-level UI smoke: email signup unchecked-checkbox validation, privacy concern prefill modal, version-bump re-acceptance popup with change summary/links (implemented/unit-tested; popup activates on the next policy version bump and has not been exercised by publishing a production version bump)
