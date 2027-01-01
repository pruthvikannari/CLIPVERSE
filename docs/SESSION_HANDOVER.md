# CLIPVERSE — Session Handover Log

> Maintained per **Section 10 (Session Handover Protocol)** of `AGENTS.md`.
> Every AI coding agent and human developer must read this file at the start of a new session and update it at the end of every session.

---

## Last Updated
- **Date**: 2027-01-01
- **Active Branch**: `main` (Phase 19 merged via PRs #3/#4/#5 and live-verified, including disposable-account deletion/RLS checks; owner follow-ups listed below; legal update popup feature merged)
- **Default Branch**: `main` remains the released tree; `develop` is the integration branch.
- **Releases**: `debug-latest` → `CLIPVERSE-debug-v<package-version>.apk`; signed releases → `CLIPVERSE-release-v<package-version>.apk`; demo assets remain `clipverse-setup-assistant.mp4`, `setup-assistant-demo.gif`, and `frame-14s.png`.

## Last Completed Milestone
- **Phase 19 — Legal compliance, Privacy Policy & Terms system** (2026-12-30, deployed and live-verified 2026-12-31)
  - Full app-specific Privacy Policy v1.0 and Terms & Conditions v1.0 (`apps/web/src/lib/legal/config.ts`, `documents.ts`) grounded in real data flows/processors and India DPDP Act 2023 / IT Act 2000 / Consumer Protection Act 2019 context; operator entity/address/grievance officer remain honest configurable placeholders (`VITE_LEGAL_*`).
  - Public unauthenticated `/privacy` and `/terms` pages (`LegalDocumentPage.tsx`) + in-app legal reader modal (`LegalDocumentModal.tsx`) matching the lime-on-black design.
  - Mandatory unchecked signup acceptance checkbox with clickable links and validation (`LoginPage.tsx`); blocking acceptance/re-acceptance gate (`LegalAcceptanceGate.tsx`, `AuthContext.tsx`, `App.tsx`) covering Google/GitHub OAuth, guest sessions, email signup and version updates without bypass.
  - `supabase/migrations/0011_legal_compliance.sql`: `legal_documents` version catalogue + append-only `user_legal_consents` ledger (RLS owner SELECT/INSERT only, unique user/doc/version, UTC timestamp, cascade delete) with `public.legal_documents` typed in `lib/supabase.ts`.
  - **Settings → Legal & Privacy** center (`LegalPrivacyPanel.tsx`): current status, readers, About CLIPVERSE, acceptance history, functional privacy preferences (push notifications + automatic update checks), **Request My Data**, **Delete My Account** (typed DELETE confirmation + retained-copy disclosure), **Contact Privacy Support**, **Report a Privacy Concern** (prefills `ReportProblemModal`).
  - New JWT-protected Edge Function `supabase/functions/account-privacy/index.ts` (`verify_jwt = true`): JSON data export excluding secrets; self-service account deletion with last-admin guard, storage cleanup (`clipverse-media` clip/thumb/report files), problem-report deletion, auth cascade, best-effort audit logging and honest failure handling.
  - Deployed live: migration `0011` applied (workflow `52774055619`); all Edge Functions including `account-privacy` deployed (workflow `52774015242`, 401 JWT probe verified); PR #3 merged to `main` (`a9ffcd8`, CI run `52774015333`); Vercel project reconnected from old `pruthvikannari/project-clipverse` repo to `pruthvikannari/CLIPVERSE`; production bundle `index-CBmIlEsv.js` live 2026-12-31 17:02 UTC.
  - Live legal verification: `/privacy` + `/terms` HTTP 200 and Privacy Policy rendered (screenshot); Google Cloud OAuth app published **In production** (`CLIPVERSE Web`, branding URLs + authorized domain `project-clipverse.vercel.app`, home/privacy/terms links saved); Supabase Google provider enabled; live Google sign-in succeeded; new Google account blocked by legal gate until acceptance and consent rows recorded (2026-12-31 17:59:52 UTC, method `onboarding_gate`); Settings → Legal & Privacy displayed Accepted status/history; **Request My Data** downloaded `clipverse-data-export-2026-12-31.json` (valid JSON, included account + legal consents with UTC timestamps, excluded secrets/tokens/other users).
  - Live disposable-account privacy checks (2026-12-31): consent ledger RLS verified append-only (client UPDATE/DELETE affected 0 rows; cross-user insert denied; public `legal_documents` returns both v1.0 current; methods `onboarding_gate` and `signup_checkbox` recorded with DB UTC timestamps); account deletion verified through the deployed `account-privacy` function (invalid action 400, missing/lower-case confirm 400 with account intact, confirmed delete removed 2 uploaded storage objects, auth user removed, post-delete export 401, unauthenticated invocation 401). Deployed bundle `index-CwottvTl.js` (2026-12-31 18:17:30 GMT) contains signup validation, concern-prefill and typed-delete markers.
  - Remaining owner-dependent items: confirmed operator entity/address/grievance officer values in Vercel env (`VITE_LEGAL_*`), lawyer review incl. DPDP children's-data age gate (current 13+), optional Google branding verification/custom domain, SMTP/email-confirmation setup for public email signup, Manual Linking test, APK review. Interactive browser clicks for signup checkbox validation, privacy concern prefill and version-bump re-acceptance are implemented/deployed and covered by unit tests + live bundle markers, not clicked through this pass.
  - **Legal update popup** (2027-01-01): `LEGAL_DOCUMENTS` metadata now carries `changeSummary` bullets; `pendingLegalUpdates()` in `consent.ts` derives changed document(s) and previous accepted version; `LegalAcceptanceGate.tsx` renders a formal **Legal update** popup for returning users listing only changed docs, `Version old → new`, effective date, **What changed** bullets, **Read updated …** and **Open public page** links, and **Accept update & continue** (new documents show a **New** badge). Documentation updated (README, `docs/LEGAL_COMPLIANCE.md`, CHANGELOG, roadmap/work log). Local checks: web type-check PASS, **102** web tests PASS (12 legal tests), production web build PASS. No production version bump was published, so existing v1.0 consents are unaffected; popup activates on the next version bump.
  - Verified locally: `pnpm type-check` passed (4/4 packages); `pnpm test` passed (web **102** tests / 8 files, worker 7 tests); `pnpm --filter @clipverse/web build` passed.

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
- `pnpm --filter @clipverse/web test` → **PASSED** (8 files, **102 tests**, incl. 12 legal tests; added `pendingLegalUpdates` coverage for single-doc, both-doc, first-time and newly-added-document cases).
- `pnpm --filter @clipverse/worker test` → **PASSED** (7 tests).
- `pnpm type-check` (all packages) → **PASSED** (4/4).
- `pnpm test` (monorepo) → **PASSED** (web 102 + worker 7).
- `pnpm --filter @clipverse/web build` → **PASSED** (Vite production build; latest local bundle includes the legal update popup `changeSummary` / `Open public page` / `Accept update & continue` strings).
- `pnpm lint` → no configured lint task (repo has no ESLint config); documented, not a failure.
- **Live Supabase** → migration `0011` applied (workflow `52774055619`); all Edge Functions deployed (workflow `52774015242`); `account-privacy` unauthenticated probe returns `401 UNAUTHORIZED_NO_AUTH_HEADER`.
- **Live Vercel** → `https://project-clipverse.vercel.app/privacy` and `/terms` return **200**, production asset `index-CBmIlEsv.js` (2026-12-31 17:02 UTC) contains legal system code; Privacy Policy page rendered and confirmed by owner screenshot.
- **Live Google OAuth** → OAuth app `CLIPVERSE Web` published **In production**; Supabase Google provider **ENABLED**; Google sign-in succeeded with no errors; new account recorded legal acceptance (`Privacy Policy v1.0` + `Terms & Conditions v1.0`, 2026-12-31 17:59:52 UTC, `onboarding_gate`) and Settings → Legal & Privacy showed **Accepted** + history.
- **Live data export** → `Request My Data` downloaded `clipverse-data-export-2026-12-31.json` (generated 2026-12-31T18:05:55.882Z); valid JSON with account, legal documents catalogue, legal consents (UTC timestamps) and `excluded_for_security` list; no secrets/tokens present.
- **Live consent ledger / RLS (disposable guest)** → **PASSED**: public `legal_documents` read both v1.0 current; insert/upsert of both consents (`onboarding_gate`, `signup_checkbox`) recorded DB UTC timestamps; own UPDATE/DELETE affected 0 rows; cross-user insert denied; rows unchanged.
- **Live disposable-account deletion** → **PASSED (API level)**: invalid action 400; delete without `DELETE` / wrong case 400 and account intact; confirmed delete returned `deleted: true`, `media_objects_removed: 2`, retained notice present; `getUser()` failed after delete; export after delete returned 401; unauthenticated function POST/GET returned 401. Audit writes are best-effort and not queried directly by client.
- **Live bundle markers** → latest production bundle `index-CwottvTl.js` (2026-12-31 18:17:30 GMT) includes signup validation/checkbox id, pending marker, gate checkbox, privacy concern prefill values and typed-delete/export helpers.
- Not executed as interactive browser clicks this pass: email signup unchecked-checkbox validation, privacy concern prefill modal, version-bump re-acceptance popup (now implemented with change summary + links; covered by 12 legal unit tests and build, no live version bump published); audit-log row inspection; Gradle APK build.

## Known Errors / Blockers
1. **Owner legal inputs required** — `VITE_LEGAL_ENTITY_NAME`, `VITE_LEGAL_ENTITY_ADDRESS`, `VITE_LEGAL_GRIEVANCE_OFFICER` (and confirmed contact/grievance emails, jurisdiction) must be provided and set in Vercel env before commercial launch; age gate remains 13+ pending owner/lawyer DPDP children's-data decision; legal documents require qualified lawyer review and are not a substitute for legal advice.
2. **Optional browser-level UI smoke** — email signup checkbox validation requires SMTP/confirmation or a disposable email to exercise end-to-end; privacy concern prefill/version-bump re-acceptance are covered by unit tests and deployed bundle markers but not clicked live. No code blocker.
3. **Google branding verification** — OAuth app is published In production and works for sign-in; Verification Center shows a branding warning (logo/name not shown until brand verification). Google account chooser still displays Supabase callback host `kbpoytfwmnzasjacuhip.supabase.co` on the free plan; only a paid Supabase custom domain or custom OAuth flow would change that host. Client secret is stored only in Supabase (and owner's downloaded JSON) — never commit it.
4. **Guest→Google/GitHub linking untested live** — requires Manual Linking enabled in Supabase Auth.
5. **Signed release APK** still needs `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `ANDROID_STORE_PASSWORD`.
6. **Custom SMTP** — with confirmations enabled, email signup depends on SMTP; Google sign-in works without it; see `docs/SUPABASE_FREE_PLAN_SETUP.md`.
7. **ESLint not configured** — `pnpm lint` runs zero tasks.
8. **Worker not hosted yet** — clipping jobs remain pending until a worker host is available; Phase 16 workspace data-plane worker/publishing remains pending.
9. External clipping providers (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`) remain `manual_only` / `unverified`.

## Exact Next Steps
1. Owner to provide confirmed operator details for Vercel env (`VITE_PUBLIC_APP_URL`, `VITE_LEGAL_ENTITY_NAME`, `VITE_LEGAL_ENTITY_ADDRESS`, `VITE_LEGAL_CONTACT_EMAIL`, `VITE_LEGAL_GRIEVANCE_OFFICER`, `VITE_LEGAL_GRIEVANCE_EMAIL`, `VITE_LEGAL_JURISDICTION`) and redeploy; optionally submit Google OAuth branding verification or set a custom domain.
2. Have a qualified lawyer review the final Privacy Policy/Terms, entity/address/officer disclosures and DPDP children's-data approach (current age gate 13+) before commercial launch.
3. Optional browser smoke if desired: disposable email signup checkbox + concern prefill; version-bump re-acceptance on staging. Enable Manual Linking + finish guest→Google/GitHub test; set up SMTP; configure signed release APK secrets; merge/push Phase 18 branch work if still unmerged; host the worker.
