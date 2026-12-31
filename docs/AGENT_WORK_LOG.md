# CLIPVERSE — Multi-Agent Work Log & Phase Tracker

> **Mandatory Rule (`AGENTS.md`)**: Every AI coding agent (Antigravity, Codex, OpenCode, Claude, etc.) MUST read this file at the start of a session and append its completed work, pending tasks, and planned phases before ending the session.

---

## Agent Activity Ledger

| Date | Agent | Branch | What Was Done | Status |
| --- | --- | --- | --- | --- |
| 2026-11-24 | Antigravity | `main`, `develop` | Phase 0 & 1: Repository governance (`AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`), monorepo scaffolding (`pnpm` + `Turborepo`), `packages/shared`, `packages/config`. | Completed |
| 2026-12-01 | Antigravity | `develop` | Phases 2–9: Initial 14-screen React+Vite+Capacitor app, `ConnectionsPage`, Supabase schema `0001`, Edge Functions (`invite-user`, `manage-secrets`, `oauth-connect`), 24/7 Cloud Worker (`services/worker`), GitHub Actions (`ci.yml`, `android-debug.yml`, `android-release.yml`). | Completed & Pushed |
| 2026-12-08 | Other Coding Agent | `develop` (`47315b3`) | Phases 10–14: Lime-on-black design system, Free-plan guardrails (`0003`), Google/GitHub/guest login, per-account credentials, in-app APK updater, gameplay clipping mode (`0005`), email rate limits, demo video workflow, and PostgreSQL 18 migration tests. | Completed & Pushed to `origin/develop` |
| 2026-12-12 | Antigravity | `feature/central-auth-and-db-template` | Phase 15 Design & Governance: Created `docs/AGENT_WORK_LOG.md`, updated `AGENTS.md` & `docs/SESSION_HANDOVER.md`, designed Central Auth + User DB Credential Vault + Zero-CLI Database Template system (`docs/SYSTEM_DESIGN_CENTRAL_AUTH_AND_DB_TEMPLATE.md`). | Completed |
| 2026-12-13 | OpenCode | `feature/central-auth-and-db-template` | Phase 15 Implementation: Implemented central control-plane migration (`supabase/migrations/0001_central_control_plane.sql`), Edge Functions `store-user-db` & `provision-user-db` (encrypted credential vault, auto-provision via Supabase Management API, verify required tables), combined User Workspace Template SQL (`supabase/templates/user_workspace_template.sql` combining migrations 0001–0006), frontend `WorkspaceDbProvisioner.tsx` (save encrypted creds, 1-click auto-provision with PAT, copy template SQL, verify tables), frontend dual-client architecture ready for `centralSupabase` + `workspaceSupabase`. Type-check, tests (26), and production build all pass. Branch pushed to GitHub. | Completed |
| 2026-12-13 | OpenCode | `feature/central-auth-and-db-template` | Verification: `pnpm type-check` (5 packages) PASSED, `pnpm test` (26 tests) PASSED, `pnpm --filter @clipverse/web build` PASSED. Branch pushed to origin. | Completed |
| 2026-12-13 | OpenCode | `develop` | Merged Phase 15 into `develop` (`83b88c6`); wired `WorkspaceDbProvisioner` into `ConnectionsPage`; added `lib/workspaceTemplate.ts` (single template source + Supabase SQL Editor prefilled link); moved the vault to `supabase/migrations/0007_central_control_plane.sql` (idempotent, excluded from the user template); added `supabase-functions-deploy.yml`; Setup Assistant: removed the APK-build topic and replaced "Create the Supabase database" with "Create database from template" + direct prefilled link; new `docs/CENTRAL_AUTH_SETUP.md`; README/ROADMAP/CHANGELOG/PHONE_SETUP/FREE_PLAN docs updated. Type-check, 26 tests and production build pass. | Completed & Pushed |
| 2026-12-13 | OpenCode | `develop` | Phase 16 groundwork: workspace account linking (`0008_workspace_account_link.sql`, `store-user-db.link_workspace`, `lib/workspace.ts`, `AuthContext` silent restore), data-plane switch `lib/db.ts` (sources/jobs/clips, experimental + default off), Connections Step 3 UI (email/password, link, disconnect, toggle), 37 tests, version bump to 0.2.0, docs/CHANGELOG/ROADMAP updated. Worker + publishing on per-user databases remain open. | Completed & Pushed |
| 2026-12-13 | OpenCode | `develop` | Applied `0008` to the live project (Actions `49100783159`), fixed the Android debug workflow to publish `develop` builds (v0.2.0 asset now in `debug-latest`), unblocked Edge Function deployment (push trigger + `--yes`, generated and stored the missing `ENCRYPTION_KEY`), deployed all 7 functions (`49101259050`). | Completed & Pushed |
| 2026-12-13 | OpenCode | `develop` | Replaced the app icon everywhere (launcher, round, adaptive foreground, all splash screens, favicon/PWA/apple-touch, in-app Logo) with the green squircle mark. Added `apps/web/scripts/generate-icons.mjs` (SDF renderer + PNG encoder, no deps), committed the native res overlay under `apps/web/native/android/res/`, and switched both APK workflows to `cp -R native/android/res/.`. Type-check, 37 tests and the web build pass. | Completed & Pushed |
| 2026-12-13 | OpenCode | `develop` | v0.2.1: replaced the icon with the supplied artwork (`native/icon-source.png`, green squircle + glowing play mark). `scripts/generate-icons.mjs` now decodes that PNG, extracts the white glyph for the adaptive foreground and area-average resamples launcher/round/foreground icons, all 11 splash screens and the web icons. Root cause of "App not installed" fixed: the debug keystore secret could not be decoded, so CI silently re-signed every build with an ephemeral key; a valid PKCS#12 keystore is now stored in `ANDROID_DEBUG_KEYSTORE_BASE64` (alias `clipverse`), the workflow prints the APK certificate, and release notes carry SHA-256 + install troubleshooting. Type-check, 37 tests and web build pass. | Completed & Pushed |
| 2026-12-13 | OpenCode | `develop` | v0.2.2: fixed the crash after sign-in — `initCapacitorPlugins()` called `PushNotifications.register()` once a user existed, and without `google-services.json` that reaches `FirebaseMessaging.getInstance()`, which throws and is rethrown by Capacitor as an uncaught `RuntimeException`. Registration is now gated by `VITE_PUSH_ENABLED` (default `false` in the Android workflow). Added `lib/passwordStrength.ts`, `components/PasswordStrengthMeter.tsx` and 5 unit tests (42 total), showing Weak/Medium/Strong and the missing rules, wired into the sign-up form with a blocking, plain-language error; rewrote the sign-up subtitle and footer copy. Type-check, 42 tests and web build pass. | Completed & Pushed |
| 2026-12-13 | OpenCode | `develop` | v0.2.3: fixed Setup Assistant routing — `api key` keywords pointed at the Supabase URL topic, so "how to configure api key" never reached the AI keys. Added the `ai-provider-keys` topic (vault location, provider links, worker fallback), made it a default suggestion, added `docs/AI_KEYS_SETUP.md`, an "Add your AI key" CTA on Clipping Engines, and 4 assistant routing tests (46 total). Type-check, tests and web build pass. | Completed & Pushed |
| 2026-12-13 | OpenCode | `develop` | v0.2.4: expanded the assistant into a whole-app knowledge base — 16 new topics (app tour/screen map, YouTube, TikTok, Instagram/Facebook, publishing failures, clips/captions, sources/discovery, jobs pending/worker offline, analytics/scores, account switching, notifications, workspace data plane, app updates, admin roles, security, hook scoring/auto-publish), renamed the UI to "CLIPVERSE Assistant", added `docs/APP_GUIDE.md`, and grew routing tests to 79. Type-check, tests and web build pass. | Completed & Pushed |

---

## Planned Phases & Current Status

### Completed Phases (0 – 14)
- **Phase 0–1**: Repository foundation & monorepo scaffolding.
- **Phase 2–4**: React/Capacitor mobile UI, Supabase schema, RBAC, and Edge Functions.
- **Phase 5–8**: Cloud worker, FFmpeg/Whisper/GPT-4o pipeline, social publishers, analytics.
- **Phase 9–11**: GitHub Actions CI/CD, Debug & Release APK workflows, `pnpm-lock.yaml` fix.
- **Phase 12**: Lime-on-black UI reskin, Supabase Free-plan guardrails, `admin` promotion model.
- **Phase 13**: Google/GitHub/guest accounts, per-account credentials, in-app APK update checker.
- **Phase 14**: Gameplay clipping mode, public URL ingestion, post-publish performance scoring.

### Completed Phases (0 – 15)
- **Phase 15: Central Auth + User DB Credential Vault + Zero-CLI DB Template** *(Completed)*
  - [x] System design (`docs/SYSTEM_DESIGN_CENTRAL_AUTH_AND_DB_TEMPLATE.md`).
  - [x] Central DB migration (`supabase/migrations/0007_central_control_plane.sql`).
  - [x] Zero-CLI combined User DB Template (`supabase/templates/user_workspace_template.sql`).
  - [x] Central Edge Functions (`store-user-db`, `provision-user-db` with `auto_provision` + `verify` actions).
  - [x] Frontend `WorkspaceDbProvisioner.tsx` (save encrypted creds, one-tap template install with PAT, prefilled SQL Editor template link, copy template SQL, verify tables).
  - [ ] Promote verified `develop` → `main` so `debug-latest` / `v0.2.0` APK reflects all latest changes.
- **Phase 16: Live Cloud Verification & Release** *(Pending)*
  - [ ] Run GitHub Actions CI & `android-debug.yml` on `develop`/`main` and verify downloadable APK.
  - [ ] Live end-to-end test with Central Supabase + User Target Supabase.
| 2026-12-13 | OpenCode | `develop` | v0.2.5: fixed the broken "Open CLIPVERSE template in SQL Editor" link — the assistant embedded the full 58 KB workspace template in `?content=`, producing a ~300 KB URL that Android only opened truncated. Added `workspaceTemplateEditorUrl()`/`canPrefillWorkspaceTemplate()` (prefill only under 6 KB, otherwise the plain editor) and a unit test that the template never lands in a URL; the assistant topic now offers an inline **Copy template SQL** action with short SQL Editor / new-project / API / template-file links, and Connections leads with Copy Template SQL + Open SQL Editor + Template file. README, CENTRAL_AUTH_SETUP, ROADMAP and the central-auth system design describe the copy-and-paste flow. Type-check, 82 tests and web build pass. | Completed & Pushed |
| 2026-12-13 | OpenCode | `develop` | Design-system pass (no version bump, no APK review yet): added shared skeleton primitives with a fade/glow animation and converted every data screen (Overview, Jobs, Clips, Publishing, Sources, Social Accounts, Analytics, Notifications, Users, Connections, Settings, Engines, AI Intelligence) plus the app boot screen; exposed `NotificationContext.isLoading`; added skeleton-hold for Connections/Settings to stop default-value flashes; rebuilt AI Intelligence around real clip counts, hook averages, caption coverage and vault key status (removed fabricated recommendations); shared `lib/platforms.ts` and `lib/chartTheme.ts`, new `ink` token, 10px→11px labels; raised the assistant launcher above the mobile tab bar. Type-check, 82 tests and production build pass. | Completed (local commit) |

## 2026-12-25 — Phase 18 Visual Refresh, Assistant Navigation, Branding & Guest Binding

| Date | Agent | Branch | What Was Done | Status |
| --- | --- | --- | --- | --- |
| 2026-12-25 | OpenCode | `feature/dashboard-visual-refresh` | Assistant & navigation overhaul (`5fd26cf`), dashboard visual refresh and System Status links (`501257f`), unified glowing play logo with black adaptive launcher background (`40b9fde`, `dd592c0`), hidden workspace identifiers/anon key previews (`73340fe`). Docs synced. | Completed (local commits; branch ahead of origin) |
| 2026-12-25 | OpenCode | `feature/dashboard-visual-refresh` | Guest account binding to Google/GitHub via `supabase.auth.linkIdentity` in Settings → Account (`linkWithProvider`, `lib/oauth.ts`, `AccountPanel.tsx`, `GoogleMark.tsx`), preserving the same user id/workspace/clips; profile email/name/avatar sync on upgrade (`lib/profileSync.ts`); workspace-session restore across the email change; actionable Manual Linking / already-linked errors including web/deep-link callback errors (`readAuthRedirectError`); assistant knowledge and docs updated. Type-check, 90 tests and web build pass. | Completed locally; commit/push and APK + live Supabase linking test pending |

## 2026-12-30 — Phase 19 Legal Compliance, Privacy Policy & Terms System

| Date | Agent | Branch | What Was Done | Status |
| --- | --- | --- | --- | --- |
| 2026-12-30 | OpenCode | `feature/legal-compliance` | Implemented full legal compliance stack: app-specific Privacy Policy v1.0 + Terms & Conditions v1.0 (`lib/legal/config.ts`, `documents.ts`) with configurable `VITE_LEGAL_*` operator placeholders and India DPDP/IT/Consumer Protection alignment; public `/privacy` and `/terms` pages + in-app reader modal; mandatory unchecked signup checkbox with clickable links/validation; blocking `LegalAcceptanceGate` for OAuth/guest/re-acceptance wired through `AuthContext`/`App.tsx`; migration `0011_legal_compliance.sql` (`legal_documents` + append-only `user_legal_consents` with RLS); `LegalPrivacyPanel` in Settings → Legal & Privacy (documents, About, history, privacy preferences, data export, typed-confirm account deletion, contact support, pre-filled privacy concern report); JWT-protected `account-privacy` Edge Function for export/delete with storage cleanup, last-admin guard, audit logging and honest errors; `docs/LEGAL_COMPLIANCE.md`; docs/env updates; 11 new legal tests. Verified: `pnpm type-check` PASS (4/4), `pnpm test` PASS (web 101 + worker 7), web build PASS. Merged to `main` via PR #3 (`a9ffcd8`). | Supabase migration `0011` applied live (workflow `52774055619`); `account-privacy` + all Edge Functions deployed (workflow `52774015242`; 401 JWT probe verified); CI PASS on `main` (`52774015333`) |
| 2026-12-31 | OpenCode + owner | `docs/legal-deploy-status` | Diagnosed stale Vercel site: project was connected to old repo `pruthvikannari/project-clipverse` (Dec 25 build). Owner disconnected and reconnected Vercel project `project-clipverse` to `pruthvikannari/CLIPVERSE` via dashboard; docs updated with live Supabase verification and deployment status. | Vercel production build triggered from `main`; verify `/privacy` + `/terms` and run live legal functional tests |

### Current Pending List (as of 2026-12-31)
- [ ] Confirm Vercel production deployment from `main` succeeded; verify `/privacy` + `/terms` serve the new legal bundle and render policy content.
- [ ] Run live legal functional tests (signup checkbox validation, OAuth/guest gate, export, delete) and configure Google Cloud OAuth branding URLs on an owner-verified authorized domain before publishing.
- [ ] Confirm operator placeholders (`VITE_LEGAL_*`) and complete legal review (DPDP children's-data age gate, processor regions, jurisdiction-specific terms) before commercial launch.
- [ ] Enable **Manual Linking** in the Supabase project and run a live guest → Google / guest → GitHub binding test on web and Android (same account id, workspace, clips; reload restores; test the already-linked-elsewhere error).
- [ ] Run GitHub Actions CI and `android-debug.yml`, install the fresh APK from `debug-latest`, and test dashboard/assistant/logo/binding on device.
- [ ] Promote verified branches `develop` → `main` when ready for release.
- [ ] Signed release APK secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `ANDROID_STORE_PASSWORD`).
- [ ] Confirm migrations `0005` and `0008` (and the latest central vault migration) are applied in every active/customer project; run live publish/analytics tests.
- [ ] Configure custom SMTP or turn email confirmations off before public signup.
- [ ] Add ESLint config so `pnpm lint` is meaningful.
- [ ] Phase 16 remaining: worker + publishing on per-user databases, QR transfer, encrypted backup import/export.
- [ ] Live end-to-end tests: two accounts + admin promotion, storage quotas, update prompt, external clipping providers (remain `manual_only`/`unverified`).
