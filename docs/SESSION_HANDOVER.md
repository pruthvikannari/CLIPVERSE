# CLIPVERSE — Session Handover Log

> Maintained per **Section 10 (Session Handover Protocol)** of `AGENTS.md`.
> Every AI coding agent and human developer must read this file at the start of a new session and update it at the end of every session.

---

## Last Updated
- **Date**: 2026-12-25
- **Active Branch**: `feature/dashboard-visual-refresh` (Phase 18 work verified locally; pushed on this branch)
- **Default Branch**: `main` remains the released tree; `develop` is the integration branch.
- **Releases**: `debug-latest` → `CLIPVERSE-debug-v<package-version>.apk`; signed releases → `CLIPVERSE-release-v<package-version>.apk`; demo assets remain `clipverse-setup-assistant.mp4`, `setup-assistant-demo.gif`, and `frame-14s.png`.

## Last Completed Milestone
- **Phase 18 — Visual refresh, assistant navigation, unified branding & guest account binding** (2026-12-25)
  - Monday-first dashboard charts, clickable System Status rows linking to Settings.
  - Workspace identifiers and anon key previews hidden in Settings → Account and `WorkspaceDbProvisioner`; guest sessions labelled **Guest**.
  - Unified glowing play logo across web/PWA icons, Android launcher/adaptive foreground/splash and the in-app header; black adaptive launcher background.
  - Mobile "More" tab removed; AI Assistant is a lime-outline nav item in the desktop sidebar and mobile "All sections" sheet with active glow, mounted from `AppShell`.
  - **Guest account binding**: a guest can open **Settings → Account → Bind this guest account** and choose **Continue with Google** or **Continue with GitHub**. Uses `supabase.auth.linkIdentity` (PKCE redirect on web; `clipverse://auth-callback` via `@capacitor/browser` on Android), keeps the same user id/workspace/clips/settings, syncs the profile's guest email/name/avatar from the provider, preserves the guest's workspace session across reloads, and shows actionable errors for disabled Manual Linking or an identity already linked elsewhere (including web/deep-link callback errors).
  - README, CHANGELOG, ARCHITECTURE, APP_GUIDE, CENTRAL_AUTH_SETUP, SUPABASE_FREE_PLAN_SETUP, ROADMAP and AGENT_WORK_LOG updated.
  - Verified locally: `pnpm --filter @clipverse/web type-check` passed; `pnpm --filter @clipverse/web test` passed (7 files, 90 tests); `pnpm --filter @clipverse/web build` passed.

## Previous Completed Milestones
- **Phase 17** — Design-system consistency + skeleton loading states across all screens.
- **Phase 16 (partial)** — Workspace sign-in (`0008`) and experimental data-plane switch; worker/publishing on per-user databases, QR transfer and encrypted backup remain pending.
- **Phase 15** — Auth hardening, Central Auth + encrypted credential vault (`0007`), zero-CLI workspace template and Edge Functions (`store-user-db`, `provision-user-db`, etc.). Per work log on 2026-12-13, migrations through `0008` and all 7 Edge Functions were applied/deployed to the live project.
- **Phase 14** — Gameplay clipping mode, public URL ingestion, post-publish performance scoring (`0005`).
- **Phases 0–13** — Monorepo, React/Vite/Capacitor app, Supabase schema/RLS/Edge Functions, worker/publishers/analytics, GitHub Actions APK workflows, public launch/admin controls, free-plan guardrails, Google/GitHub/guest login, per-account credentials and in-app update checker.

## Current Branch Files Changed (Phase 18)
- Code: `apps/web/src/contexts/AuthContext.tsx`, `components/AccountPanel.tsx`, `components/brand/GoogleMark.tsx` (**new**), `components/brand/Logo.tsx`, `components/layout/AppShell.tsx`, `components/SetupAssistant.tsx`, `pages/LoginPage.tsx`, `pages/OverviewPage.tsx`, `pages/AnalyticsPage.tsx`, `components/connections/WorkspaceDbProvisioner.tsx`, `lib/oauth.ts`, `lib/authErrors.ts`, `lib/workspace.ts`, `lib/profileSync.ts` (**new**), `lib/assistant/knowledge.ts`, `App.tsx`, native Android resources and web icons.
- Tests: `lib/__tests__/authErrors.test.ts`, `lib/__tests__/profileSync.test.ts` (**new**), `lib/__tests__/assistantKnowledge.test.ts`.
- Docs: `README.md`, `CHANGELOG.md`, `docs/ARCHITECTURE.md`, `docs/APP_GUIDE.md`, `docs/CENTRAL_AUTH_SETUP.md`, `docs/SUPABASE_FREE_PLAN_SETUP.md`, `docs/ROADMAP.md`, `docs/SESSION_HANDOVER.md`, `docs/AGENT_WORK_LOG.md`.

## Tests Performed and Results
- `pnpm --filter @clipverse/web type-check` → **PASSED**.
- `pnpm --filter @clipverse/web test` → **PASSED** (7 files, 90 tests).
- `pnpm --filter @clipverse/web build` → **PASSED**.
- `pnpm lint` → no configured lint task (repo has no ESLint config); documented, not a failure.
- Earlier PostgreSQL 18 migration tests covered `0001`–`0003`; migration `0005`/`0008` live verification status is tracked in `docs/ROADMAP.md`.
- Not executable locally in this environment: live Supabase OAuth/Manual Linking round-trip, Gradle APK build (built by GitHub Actions), real device install/update-prompt check.

## Known Errors / Blockers
1. **Guest→Google/GitHub linking is untested against the live Supabase project** — it requires **Manual Linking** to be enabled under Supabase → Authentication → Providers → Manual Linking (or Authentication settings). Without it the app shows an actionable error in Settings → Account.
2. **Signed release APK** still needs `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `ANDROID_STORE_PASSWORD`; debug APK workflow and debug keystore are already configured.
3. **Migration/provider verification** — confirm `0005` and `0008` are applied in every customer-owned/live project; run live publish/analytics tests for enabled social providers.
4. **Custom SMTP** — with email confirmations enabled, public signup depends on SMTP (or turn confirmations off); see `docs/SUPABASE_FREE_PLAN_SETUP.md`.
5. **ESLint not configured** — `pnpm lint` runs zero tasks.
6. **Phase 16 pending** — worker/publishing against per-user workspace databases, QR transfer and encrypted backup import/export.
7. External clipping providers (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`) remain `manual_only` / `unverified`.

## Exact Next Steps
1. Enable **Manual Linking** in Supabase Auth settings; test guest → Google and guest → GitHub on web and an Android debug APK: confirm the user id/workspace/clips stay, Account shows the linked provider/email, and reloading restores the session and workspace. Test the already-linked-elsewhere error path.
2. Merge `feature/dashboard-visual-refresh` into `develop`/`main` as appropriate, run GitHub Actions `android-debug.yml`/CI, and install the new APK from `debug-latest`.
3. Configure signed release APK secrets when ready to publish a release build.
4. Complete live end-to-end tests for subtle areas (two accounts + admin promotion, storage quotas, publishing/analytics, update prompt).
5. Set up SMTP (or disable email confirmations) before broad public signup.
6. Add ESLint so `pnpm lint` is meaningful; then tackle Phase 16 remaining items (worker + publishing on per-user DB, QR transfer, encrypted backup).
