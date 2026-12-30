# CLIPVERSE — Session Handover Log

> Maintained per **Section 10 (Session Handover Protocol)** of `AGENTS.md`.
> Every AI coding agent and human developer must read this file at the start of a new session and update it at the end of every session.

---

## Last Updated
- **Date**: 2026-12-30
- **Active Branch**: `feature/legal-compliance` (branched from `main` `e91cef9`; Phase 19 verified locally)
- **Default Branch**: `main` remains the released tree; `develop` is the integration branch.
- **Releases**: `debug-latest` → `CLIPVERSE-debug-v<package-version>.apk`; signed releases → `CLIPVERSE-release-v<package-version>.apk`; demo assets remain `clipverse-setup-assistant.mp4`, `setup-assistant-demo.gif`, and `frame-14s.png`.

## Last Completed Milestone
- **Phase 19 — Legal compliance, Privacy Policy & Terms system** (2026-12-30)
  - Full app-specific Privacy Policy v1.0 and Terms & Conditions v1.0 (`apps/web/src/lib/legal/config.ts`, `documents.ts`) grounded in real data flows/processors and India DPDP Act 2023 / IT Act 2000 / Consumer Protection Act 2019 context; operator entity/address/grievance officer remain honest configurable placeholders (`VITE_LEGAL_*`).
  - Public unauthenticated `/privacy` and `/terms` pages (`LegalDocumentPage.tsx`) + in-app legal reader modal (`LegalDocumentModal.tsx`) matching the lime-on-black design.
  - Mandatory unchecked signup acceptance checkbox with clickable links and validation (`LoginPage.tsx`); blocking acceptance/re-acceptance gate (`LegalAcceptanceGate.tsx`, `AuthContext.tsx`, `App.tsx`) covering Google/GitHub OAuth, guest sessions, email signup and version updates without bypass.
  - `supabase/migrations/0011_legal_compliance.sql`: `legal_documents` version catalogue + append-only `user_legal_consents` ledger (RLS owner SELECT/INSERT only, unique user/doc/version, UTC timestamp, cascade delete) with `public.legal_documents` typed in `lib/supabase.ts`.
  - **Settings → Legal & Privacy** center (`LegalPrivacyPanel.tsx`): current status, readers, About CLIPVERSE, acceptance history, functional privacy preferences (push notifications + automatic update checks), **Request My Data**, **Delete My Account** (typed DELETE confirmation + retained-copy disclosure), **Contact Privacy Support**, **Report a Privacy Concern** (prefills `ReportProblemModal`).
  - New JWT-protected Edge Function `supabase/functions/account-privacy/index.ts` (`verify_jwt = true`): JSON data export excluding secrets; self-service account deletion with last-admin guard, storage cleanup (`clipverse-media` clip/thumb/report files), problem-report deletion, auth cascade, best-effort audit logging and honest failure handling.
  - Docs: `docs/LEGAL_COMPLIANCE.md` (new), README, CHANGELOG, ARCHITECTURE, ROADMAP, SESSION_HANDOVER, AGENT_WORK_LOG, `.env.example`.
  - Verified locally: `pnpm type-check` passed (4/4 packages); `pnpm test` passed (web **101** tests / 8 files, worker 7 tests); `pnpm --filter @clipverse/web build` passed.

## Previous Completed Milestones
- **Phase 18** — Visual refresh, assistant navigation, unified branding & guest account binding (**awaiting push/merge**; local type-check, 90 tests, web build passed on `feature/dashboard-visual-refresh`).
- **Phase 17** — Design-system consistency + skeleton loading states across all screens.
- **Phase 16 (partial)** — Workspace sign-in (`0008`) and experimental data-plane switch; worker/publishing on per-user databases, QR transfer and encrypted backup remain pending.
- **Phase 15** — Auth hardening, Central Auth + encrypted credential vault (`0007`), zero-CLI workspace template and Edge Functions (`store-user-db`, `provision-user-db`, etc.). Per work log on 2026-12-13, migrations through `0008` and all 7 Edge Functions were applied/deployed to the live project.
- **Phase 14** — Gameplay clipping mode, public URL ingestion, post-publish performance scoring (`0005`).
- **Phases 0–13** — Monorepo, React/Vite/Capacitor app, Supabase schema/RLS/Edge Functions, worker/publishers/analytics, GitHub Actions APK workflows, public launch/admin controls, free-plan guardrails, Google/GitHub/guest login, per-account credentials and in-app update checker.

## Current Branch Files Changed (Phase 19)
- Code: `apps/web/src/lib/legal/config.ts` (**new**), `lib/legal/documents.ts` (**new**), `lib/legal/consent.ts` (**new**), `components/legal/LegalAcceptanceGate.tsx` (**new**), `components/legal/LegalDocumentContent.tsx` (**new**), `components/legal/LegalDocumentModal.tsx` (**new**), `components/legal/LegalPrivacyPanel.tsx` (**new**), `pages/LegalDocumentPage.tsx` (**new**), `pages/LoginPage.tsx`, `contexts/AuthContext.tsx`, `App.tsx`, `pages/SettingsPage.tsx`, `components/ReportProblemModal.tsx`, `lib/supabase.ts`, `vite-env.d.ts`.
- Backend: `supabase/migrations/0011_legal_compliance.sql` (**new**), `supabase/functions/account-privacy/index.ts` (**new**), `supabase/config.toml`.
- Tests: `apps/web/src/lib/legal/__tests__/legal.test.ts` (**new**, 11 tests).
- Docs/config: `docs/LEGAL_COMPLIANCE.md` (**new**), `README.md`, `CHANGELOG.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/SESSION_HANDOVER.md`, `docs/AGENT_WORK_LOG.md`, `.env.example`.

## Tests Performed and Results
- `pnpm --filter @clipverse/web type-check` → **PASSED**.
- `pnpm --filter @clipverse/web test` → **PASSED** (8 files, **101 tests**, incl. 11 new legal tests).
- `pnpm --filter @clipverse/worker test` → **PASSED** (7 tests).
- `pnpm type-check` (all packages) → **PASSED** (4/4).
- `pnpm test` (monorepo) → **PASSED** (web 101 + worker 7).
- `pnpm --filter @clipverse/web build` → **PASSED** (Vite production build).
- `pnpm lint` → no configured lint task (repo has no ESLint config); documented, not a failure.
- Not executable locally in this environment: live Supabase migration/Edge deployment, live browser auth/export/delete round-trip, Google OAuth publishing (requires deployed legal URLs on an owner-verified authorized domain), Gradle APK build.

## Known Errors / Blockers
1. **Legal pages are not yet live on Vercel** — after commit/push, Vercel must redeploy `apps/web` and `/privacy` + `/terms` must return HTTP 200 before Google OAuth Branding can use them.
2. **Migration `0011` and `account-privacy` Edge Function are not yet deployed** — apply migration via the Supabase Migrations workflow and let the functions workflow deploy `account-privacy` (push to GitHub triggers functions workflow; migrations workflow is manual dispatch). Until deployed, the legal gate shows a clear storage-not-available error and export/delete invoke fails honestly.
3. **Google OAuth Publish is blocked** — Google Cloud OAuth branding requires homepage/privacy/terms URLs on an owner-verified authorized domain; `project-clipverse.vercel.app` is not an owned/authorized domain. Need a custom domain (or verified domain) plus real legal entity/contact placeholders configured in Vercel env before publishing (no Testing workaround).
4. **Legal placeholders** — `VITE_LEGAL_ENTITY_NAME`, `VITE_LEGAL_ENTITY_ADDRESS`, `VITE_LEGAL_GRIEVANCE_OFFICER` (and grievance email if different) must be filled before commercial launch; age gate remains 13+ pending DPDP children's-data review; documents are not a substitute for legal advice.
5. **Guest→Google/GitHub linking untested live** — requires Manual Linking enabled in Supabase Auth.
6. **Signed release APK** still needs `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `ANDROID_STORE_PASSWORD`.
7. **Custom SMTP** — with confirmations enabled, public signup depends on SMTP; see `docs/SUPABASE_FREE_PLAN_SETUP.md`.
8. **ESLint not configured** — `pnpm lint` runs zero tasks.
9. **Worker not hosted yet** — clipping jobs remain pending until a worker host is available; Phase 16 workspace data-plane worker/publishing remains pending.
10. External clipping providers (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`) remain `manual_only` / `unverified`.

## Exact Next Steps
1. Commit and push `feature/legal-compliance` (or merge to `main`/trigger Vercel production) so Vercel deploys the legal pages. Verify `https://project-clipverse.vercel.app/privacy` and `/terms` return HTTP 200 and render policy content.
2. Apply migration `0011_legal_compliance.sql` to Supabase project `kbpoytfwmnzasjacuhip` (Actions → Supabase Migrations → Run workflow, or SQL Editor) and confirm the functions workflow deployed `account-privacy`. Verify `legal_documents` rows + RLS + function logs.
3. Run live functional tests: email signup unchecked blocked; checked records both consents; guest/Google gate blocks until accepted; export JSON downloads; delete test account removes storage/auth/data and leaves minimal audit row; privacy concern prefill.
4. Configure owner-verified custom domain for the legal pages, add Vercel env `VITE_PUBLIC_APP_URL` + `VITE_LEGAL_*` values, add homepage/privacy/terms URLs + authorized domain in Google Cloud OAuth branding, then finish Google OAuth client + Supabase provider and publish.
5. Enable Manual Linking + finish guest→Google/GitHub test; set up SMTP; configure signed release APK secrets; merge/push Phase 18 branch work if still unmerged; host the worker.
6. Have a qualified lawyer review the final Privacy Policy/Terms, entity/address/officer disclosures and DPDP children's-data approach before commercial launch.
