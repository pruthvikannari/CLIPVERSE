# CLIPVERSE — Legal Compliance, Privacy Policy & Terms System

> **Important:** This document describes how the CLIPVERSE legal-compliance
> system is implemented and verified. It is engineering documentation, not
> legal advice. Completing this system does **not** mean CLIPVERSE is
> "fully compliant" with every law or platform rule. Before a commercial
> launch, have a qualified lawyer in your jurisdiction review the documents,
> fill in the operator placeholders and confirm your retention/processor
> arrangements.

---

## 1. What Was Built

Instead of two static HTML files, CLIPVERSE now has an app-specific legal
compliance stack wired into authentication, onboarding, settings, storage and
the database:

| Layer | Implementation |
| --- | --- |
| **Document source & versions** | `apps/web/src/lib/legal/config.ts` (document metadata, versions, operator/env placeholders) and `apps/web/src/lib/legal/documents.ts` (full Privacy Policy and Terms & Conditions content). |
| **Public legal pages** | `/privacy` and `/terms` rendered by `apps/web/src/pages/LegalDocumentPage.tsx` (no auth required, public SPA routes rewritten by Vercel). |
| **In-app reader** | `LegalDocumentModal.tsx` + `LegalDocumentContent.tsx` matching the lime-on-black design tokens, with version/effective date and a link to the public page. |
| **Version catalogue** | `supabase/migrations/0011_legal_compliance.sql` creates `public.legal_documents` (one current version per document type, public read, admin/service-role write). |
| **Consent ledger** | Same migration creates `public.user_legal_consents` with owner-only append/read RLS, unique `(user_id, doc_type, doc_version)` and database-generated UTC `accepted_at`. |
| **Consent client service** | `apps/web/src/lib/legal/consent.ts` fetches consent history, checks current acceptance, records acceptances and stores a short-lived pre-auth signup marker. |
| **Auth integration** | `AuthContext.tsx` loads legal status for every signed-in account and exposes `acceptLegal`/`refreshLegalConsents`; `App.tsx` blocks the app shell with `LegalAcceptanceGate` until both current documents are accepted. |
| **Change notification popup** | When a returning user is missing a newer version, `LegalAcceptanceGate` presents a formal **Legal update** popup for only the changed document(s): previous → current version, effective date, user-facing **What changed** bullets from `changeSummary`, **Read updated …** reader button and **Open public page** link to `/privacy` or `/terms`, plus the mandatory acceptance checkbox. Newly added documents get a **New** badge. |
| **Signup checkbox** | `LoginPage.tsx` shows an unchecked mandatory checkbox on email sign-up with clickable `/terms` and `/privacy` links and a validation message. |
| **Settings center** | `LegalPrivacyPanel.tsx` in **Settings → Legal & Privacy** provides policy reader, About CLIPVERSE, acceptance history, privacy preferences, data export, account deletion, privacy support contact and privacy concern reporting. |
| **Self-service data rights** | `supabase/functions/account-privacy/index.ts` (JWT required) implements `export` and `delete` actions with service-role storage cleanup, cascade handling and audit logging. |
| **Privacy concern reports** | `ReportProblemModal.tsx` accepts a prefill from the Legal & Privacy panel (`Privacy / Data Concern`, `Privacy / Data Rights Request`). |

---

## 2. Legal Documents & Scope

Both documents are written from actual code/configuration inspection (not a
generic template):

- **Privacy Policy v1.0** (effective 2026-12-30, 13 sections): operator/contact,
  data collected (account/profile, workspace/content, publishing/analytics,
  settings, credentials/workspace links, support reports, legal consents,
  technical/security logs, local storage), purposes and lawful bases, third
  party processors/integrations (Supabase, Vercel, Google/GitHub OAuth, OpenAI
  Whisper/GPT-4o-mini, optional AI providers exposed in Connections, social
  publishing platforms, FCM, worker hosting, GitHub API, Google Fonts),
  workspace database/admin-key boundaries, retention and deletion, security,
  rights, children/age, AI processing, international transfers, changes,
  contact. It references India's **Digital Personal Data Protection Act,
  2023**, **Information Technology Act, 2000** and **Consumer Protection Act,
  2019** as alignment context without claiming certification.
- **Terms & Conditions v1.0** (effective 2026-12-30, 15 sections): acceptance,
  eligibility/accounts, free-plan service and changes, acceptable use, user
  content/licence/takedown, AI outputs/no professional advice, third-party
  platforms, privacy, suspension/termination, IP/MIT license, disclaimers and
  limitation of liability with non-excludable consumer rights preserved,
  indemnity, governing law/dispute resolution, changes, notices.

### Operator details remain configurable

No legal entity name, postal address or Grievance Officer identity is
invented. Public Vite env vars override built-in honest fallbacks:

| Variable | Purpose | Fallback |
| --- | --- | --- |
| `VITE_PUBLIC_APP_URL` | Canonical public origin | Current browser origin or `https://project-clipverse.vercel.app` |
| `VITE_LEGAL_ENTITY_NAME` | Operator/legal entity | `CLIPVERSE (open-source project operator)` |
| `VITE_LEGAL_ENTITY_ADDRESS` | Postal address for notices | `Not published yet — a postal address can be requested by email…` |
| `VITE_LEGAL_JURISDICTION` | Governing law | `India` |
| `VITE_LEGAL_CONTACT_EMAIL` | Privacy/support contact | `support.clipverse@gmail.com` |
| `VITE_LEGAL_GRIEVANCE_OFFICER` | Grievance officer name/role | `Grievance Officer, CLIPVERSE` |
| `VITE_LEGAL_GRIEVANCE_EMAIL` | Grievance email | `VITE_LEGAL_CONTACT_EMAIL` / support email |

If you change a document materially:
1. bump `version` and `effectiveDate` in `config.ts`,
2. update the document text in `documents.ts`,
3. replace `changeSummary` in `config.ts` with short user-facing bullets describing what changed (these appear in the update popup),
4. add a migration that marks the new version current in `legal_documents`,
5. update tests/docs and redeploy.

Every signed-in account is then automatically blocked by
`LegalAcceptanceGate`, which shows the **Legal update** popup naming only the
changed document(s), their `Version old → new` transition, the effective date,
the **What changed** bullets, and links to read the updated document in-app or
open its public `/privacy` / `/terms` page. The user must tick the acceptance
checkbox and choose **Accept update & continue**, which records the new
version with `method = reacceptance_gate` while preserving the old consent
rows in history.

---

## 3. Consent Capture Flows (No Bypass)

| Entry path | How acceptance is required/recorded | `method` |
| --- | --- | --- |
| **Email sign-up** | Unchecked mandatory checkbox above "Create account". If unchecked, submit is blocked with a validation message. On valid submit a short-lived (15 min) localStorage marker bound to the current versions is written; once the new account has a session (immediately or after email confirmation) `AuthContext` records both documents for that user and clears the marker. Any failure clears the marker. | `signup_checkbox` |
| **Google / GitHub OAuth** | After the provider return establishes a session, `AppRoutes` waits for `fetchLegalConsents`. Without both current versions the app shell is not rendered; `LegalAcceptanceGate` requires the checkbox and records both documents. | `onboarding_gate` (or `reacceptance_gate` if prior rows exist) |
| **Guest session** | Same blocking gate as OAuth. Guest accounts cannot reach any workspace screen until they accept. | `onboarding_gate` |
| **Existing user after version update** | `missingLegalDocs` is non-empty, so `LegalAcceptanceGate` shows the formal **Legal update** popup listing only the changed document(s), previous → current version, effective date, **What changed** bullets (`changeSummary`), **Read updated …** and **Open public page** links, and the mandatory checkbox. Accepting inserts the new version row (append-only) while preserving the old history. | `reacceptance_gate` |
| **Consent storage unavailable / network error** | The app shows an explicit error screen with **Retry** and **Sign out**; it never falls through to the app shell. | — |

`user_legal_consents` is append-only for authenticated users: RLS provides
`SELECT` (own rows or admin) and `INSERT` (own, `accepted`, active account)
policies only. There are no `UPDATE` or `DELETE` policies. Rows are removed
only by `ON DELETE CASCADE` when the account is deleted or by `service_role`.

---

## 4. Settings → Legal & Privacy Center

`LegalPrivacyPanel.tsx` is rendered inside `SettingsPage.tsx` and provides:

1. **Current status card** — accepted / required / connection error with retry.
2. **Privacy Policy** and **Terms & Conditions** — open the in-app reader
   modal; the modal links to the public `/privacy` or `/terms` page.
3. **About CLIPVERSE** — product description, app version/build/commit,
   operator/jurisdiction/address/support contact, open-source repo link.
4. **Acceptance History** — immutable list of accepted rows (document,
   version, UTC timestamp, method, accepted status, "Earlier version" marker)
   with a refresh action and error state.
5. **Privacy Preferences** — functional toggles:
   - **Push notifications** → persists `user_settings.push_enabled`.
   - **Automatic app update checks** → persists `cv_update_auto` through
     `UpdateContext.setAutoCheck`.
   - States plainly that no advertising cookies or behavioural analytics /
     crash-reporting SDK are used.
6. **Request My Data** — invokes `account-privacy` `{ action: "export" }`,
   downloads `clipverse-data-export-YYYY-MM-DD.json`, and reports success or
   the real error from the function.
7. **Delete My Account** — modal explains exactly what is deleted and what is
   retained, requires typing `DELETE`, invokes
   `account-privacy` `{ action: "delete", confirm: "DELETE" }`, shows the real
   failure if cleanup fails, and on success displays confirmation plus
   retained-copy disclosure before local sign-out.
8. **Contact Privacy Support** — `mailto:` link to the configured support
   email with a privacy subject.
9. **Report a Privacy Concern** — opens the existing report modal pre-filled
   with category `Privacy / Data Concern` and request type
   `Privacy / Data Rights Request`.

---

## 5. Self-Service Data Rights (`account-privacy` Edge Function)

Deployed with `verify_jwt = true`; every action re-validates the caller's JWT
and active profile via `requireAuthenticatedUser` using the service-role
client (never shipped to the frontend).

### `export`

Returns a JSON snapshot of the signed-in user's central data: profile, legal
document catalogue, settings, workspace connection metadata (no encrypted key),
workspace credential metadata (no encrypted anon key/password), video
sources, discovered videos, processing jobs, clips, social account metadata
and permission scopes (no access/refresh tokens), publishing jobs, clip
analytics, notifications, device-token metadata (platform/updated_at only, no
token values), problem reports, and legal consent history. The response
lists what was excluded for security. An `audit_logs` entry
(`privacy.data_exported`) is written best-effort.

### `delete`

1. Requires `confirm: "DELETE"` in the body.
2. Refuses to delete the last active Admin.
3. Lists and removes storage objects from the private `clipverse-media`
   bucket: explicit `clips.storage_path` / `thumbnail_storage_path` /
   `problem_reports.screenshot_url` values plus per-user folder sweeps
   (`<uid>/clips`, `<uid>/thumbs`, `<uid>/reports`, legacy `reports/<uid>`).
   Any storage listing/removal error aborts deletion before the account is
   touched; the UI reports the failure instead of claiming success.
4. Deletes the user's `problem_reports` rows (their FK is `ON DELETE SET NULL`,
   so explicit deletion preserves erasure).
5. Writes a best-effort `audit_logs` entry (`account.self_deleted`,
   `self_service: true`, media count) — the FK to `profiles` becomes `NULL`
   after cascade, so no email/identity remains in that row; audit logs are
   swept after 90 days by worker housekeeping.
6. Deletes the Supabase Auth user via `auth.admin.deleteUser`, cascading the
   profile and owned rows (`profiles`, `user_settings`, `device_tokens`,
   `video_sources`, `discovered_videos`, `processing_jobs`, `clips`,
   `social_accounts`, `publishing_jobs`, `clip_analytics`, `notifications`,
   `user_connections`, `user_database_credentials`, `user_legal_consents`,
   etc.).

**Explicitly retained / not deleted:** third-party posts already published,
a separate workspace Supabase project owned by the user, provider backups
until rotation, and minimal audit/security logs. These are disclosed in the
Privacy Policy, Terms, deletion modal and API response.

---

## 6. Security & Privacy Audit Notes

| Area | Finding / Control |
| --- | --- |
| Service-role key | Only used inside Supabase Edge Functions (`createAdminClient` reading `SUPABASE_SERVICE_ROLE_KEY`). Never referenced in `apps/web` or Vite env; `.env.example` warns against exposing it. |
| Legal consent RLS | `legal_documents`: public SELECT, admin write. `user_legal_consents`: own SELECT/INSERT only; no UPDATE/DELETE; INSERT requires `status = 'accepted'`, `user_id = auth.uid()` and `is_active_user()`. |
| Consent immutability | No client update/delete policies; unique per user/document/version; timestamp generated by Postgres `NOW()` (UTC). |
| Privileged privacy actions | `account-privacy` requires JWT (`verify_jwt = true`), re-checks active profile server-side, and uses service role only server-side. |
| Export secret hygiene | Export excludes passwords, encrypted social/workspace tokens, workspace passwords, raw API/OAuth vault secrets, push token values and admin notes. |
| Storage deletion | Failure aborts deletion before auth removal; no false success. Per-user storage paths match actual worker (`<uid>/clips`, `<uid>/thumbs`) and report (`reports/<uid>`) paths. |
| Last-admin guard | Self-delete refuses when the caller is the only active Admin. |
| Rate limiting of legal reads/writes | Consent loads are simple indexed owner queries; signup marker is device-local and TTL-bound to document versions; no new paid service. |
| Third-party transparency | Documents list actual providers/integrations and optional AI providers exposed in Connections; no analytics/crash SDK is claimed because none is installed. Google Fonts network request is disclosed. |
| Placeholder honesty | No invented entity, address, officer, phone, certification or security claim. Address/officer defaults explicitly say they are unpublished/configurable. |
| Audit logs | Export/delete write `audit_logs` entries; retention follows the existing 90-day housekeeping policy. |
| Workspace isolation | Legal consents are always stored in the central project; a user's separate workspace Supabase project is not modified or deleted by account deletion (disclosed). |

### Known gaps / pre-launch legal checklist

- Fill `VITE_LEGAL_ENTITY_NAME`, `VITE_LEGAL_ENTITY_ADDRESS`,
  `VITE_LEGAL_GRIEVANCE_OFFICER` (and confirmed emails) before relying on the
  documents commercially.
- The onboarding age gate is **13+** (`age > 12`). India's DPDP Act, 2023
  generally treats a child as under 18 and may require verifiable parental
  consent and limits on tracking/behavioural advertising. The policy flags
  this for operator review; raising the age or adding parental consent is a
  product/legal decision not made unilaterally here.
- Confirm actual Supabase/Vercel/worker regions and any contractual data
  processing/transfer terms before making location-specific promises.
- Grievance response timelines are stated as aims ("within 30 days or sooner
  where applicable law requires"); confirm operational staffing can meet them.
- The documents are **not** a substitute for jurisdiction-specific legal
  review (e.g. GDPR/UK GDPR if serving EU/UK users, CCPA/CPRA for California,
  platform developer terms for YouTube/TikTok/Meta).
- No legal-hold/backup surgical deletion tooling exists beyond cascade/auth
  deletion and storage cleanup; provider backups rotate on their own schedule.

---

## 7. Deployment Runbook

1. **Database migration** (manual, once): run GitHub Actions
   **Supabase Migrations** workflow_dispatch (or apply
   `supabase/migrations/0011_legal_compliance.sql` in the Supabase SQL Editor).
   Verify `legal_documents` has two current rows and RLS is enabled on both
   new tables.
2. **Edge Function**: pushing `supabase/functions/**` or `supabase/config.toml`
   triggers the **Deploy Supabase Edge Functions** workflow, which deploys
   `account-privacy` with the other functions. Verify deployment logs.
3. **Vercel**: existing Vercel project `project-clipverse` serves `apps/web`
   with SPA rewrite so `/privacy` and `/terms` resolve to the SPA. Only
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are required; add legal
   entity variables when confirmed (never add the service-role key).
4. **Google OAuth branding**: after deployment verify public URLs
   `https://<authorized-domain>/privacy` and `https://<authorized-domain>/terms`
   return HTTP 200 and contain the policy text. Google Auth Platform accepts the
   deployed host as an authorized domain (verified live 2026-12-31 with
   `project-clipverse.vercel.app`) and the app published **In production** with
   only basic profile/email scopes; data-access verification was not required.
   Branding verification (logo/name consent display) remains optional and shows
   a warning until completed. The Google account chooser displays the Supabase
   callback host (`kbpoytfwmnzasjacuhip.supabase.co`) on the Free plan; changing
   that host requires a paid Supabase custom domain or custom OAuth flow.
5. **Functional test**: sign up with email without checking the box → blocked
   with validation message; check box → account creates and consent rows
   appear; sign out/in → no gate; guest/Google login → gate blocks until
   checked; bump version in a test/staging migration → gate reappears as
   re-acceptance; export JSON downloads; report a privacy concern prefills
   fields; delete a test account → storage/auth/data removed and audit row
   has no actor email.

---

## 8. Verification Results

Local verification run on 2026-12-30 on branch `feature/legal-compliance`:

| Check | Command | Result |
| --- | --- | --- |
| TypeScript (all packages) | `pnpm type-check` | PASS — 4/4 packages (`web`, `api`, `worker`, `shared`) |
| Web unit tests | `pnpm --filter @clipverse/web test` | PASS — 8 files, **101 tests** (11 new legal tests) |
| Worker unit tests | `pnpm --filter @clipverse/worker test` | PASS — 7 tests |
| Monorepo tests | `pnpm test` | PASS — web 101 + worker 7 |
| Production web build | `pnpm --filter @clipverse/web build` | PASS — Vite build completed |
| Lint | `pnpm lint` | Not run/not configured for meaningful lint (existing repo gap noted in roadmap) |
| Supabase migration `0011` | GitHub Actions run `52774055619` | **PASS (live)** — log: `Applying migration 0011_legal_compliance.sql... Finished supabase db push` |
| Edge Function deploy | GitHub Actions run `52774015242` | **PASS (live)** — all functions including `account-privacy` deployed; unauthenticated probe returns `401 UNAUTHORIZED_NO_AUTH_HEADER` (JWT enforced) |
| CI on `main` (`a9ffcd8`) | GitHub Actions run `52774015333` | **PASS** — type-check, worker tests, web build, worker build |
| Vercel Git connection | Vercel dashboard (2026-12-31) | **FIXED** — project had been linked to old `pruthvikannari/project-clipverse`; reconnected to `pruthvikannari/CLIPVERSE`; production deployment from `main` verified |
| Live legal pages | `https://project-clipverse.vercel.app/privacy` + `/terms` | **PASS (live)** — HTTP 200; initial production bundle `index-CBmIlEsv.js` (2026-12-31 17:02:42 GMT) contained legal system code; after the docs merge Vercel redeployed `index-CwottvTl.js` (2026-12-31 18:17:30 GMT) which still carries all legal markers; Privacy Policy rendered correctly (owner screenshot: sections 1–13, on-this-page nav, Terms link) |
| Google OAuth publishing | Google Auth Platform (2026-12-31) | **PASS (live)** — `CLIPVERSE Web` OAuth client created (Web application; JS origin `https://project-clipverse.vercel.app`; redirect `https://kbpoytfwmnzasjacuhip.supabase.co/auth/v1/callback`); Branding home/privacy/terms URLs + authorized domain `project-clipverse.vercel.app` saved; Publishing status **In production** (External); Supabase Google provider **ENABLED**; live owner sign-in succeeded with no errors. Google verification center shows an optional branding warning (logo/name not shown until branding verification); account chooser shows Supabase callback host on the Free plan. |
| Live legal gate + consent recording | Google sign-in on production (2026-12-31) | **PASS (live)** — new Google account was gated until acceptance; `onboarding_gate` rows recorded at `2026-12-31T17:59:52.966969+00:00` for both documents; Settings → Legal & Privacy showed **Accepted** (Privacy v1.0, Terms v1.0) and Acceptance History with UTC timestamp/method (owner screenshot) |
| Live data export | `Request My Data` on production (2026-12-31) | **PASS (live)** — downloaded `clipverse-data-export-2026-12-31.json` (generated `2026-12-31T18:05:55.882Z`); valid JSON with account, legal documents, legal consents (UTC timestamps) and `excluded_for_security` list; no secrets/tokens present |
| Live consent ledger / RLS (disposable guest) | Production Supabase anon client + SDK (2026-12-31) | **PASS (live)** — anonymous sign-in succeeded; public `legal_documents` returned `privacy_policy@1.0` + `terms_conditions@1.0` current; inserting/upserting both consents with methods `onboarding_gate` and `signup_checkbox` succeeded with DB-generated UTC timestamps (`2026-12-31T18:18:00Z`, `2026-12-31T18:20:34Z`); client UPDATE and DELETE on own consent rows affected **0 rows** (append-only RLS); cross-user insert (`user_id` = another UUID) was denied; rows remained unchanged |
| Live disposable-account deletion | `account-privacy` Edge Function on production (2026-12-31) | **PASS (live, API level)** — disposable anonymous account uploaded `clips/verification.png` + `thumbs/verification.png`; export before delete included 2 consents and no secret-like values; invalid action → `400`; `delete` missing `confirm` or lower-case `delete` → `400` and account stayed active; confirmed `delete` → `success: true`, `media_objects_removed: 2`, retained notice present; `auth.getUser()` then failed (auth user gone); export after delete → `401`; unauthenticated POST/GET to the function → `401`. Audit-row inserts are best-effort service-role writes and were not queried directly from a client. |
| Live bundle markers for remaining UI flows | Production bundle `index-CwottvTl.js` (2026-12-31) | **VERIFIED (deployed)** — bundle contains the signup validation message, `signup-legal-accept` checkbox id, `cv_pending_legal_acceptance` marker, `legal-gate-accept` checkbox id, privacy-concern prefill values (`Privacy / Data Concern`, `Privacy / Data Rights Request`), typed `DELETE` confirmation and `clipverse-data-export-` helper; `signup_checkbox` acceptance was also inserted and exported live through the production API. Interactive browser clicks for signup checkbox validation, concern prefill and version-bump re-acceptance were not run this pass; version-bump logic is covered by unit tests and no production version bump was performed to avoid forcing existing users to re-accept. |
| Legal update popup (local follow-up) | `pnpm --filter @clipverse/web type-check` / `test` / `build` (2027-01-01) | **PASS** — type-check passed; web tests **102** passed across 8 files (new `pendingLegalUpdates` tests cover first-time, single-document update, both-documents update and newly added document cases); production build passed. The update popup logic is unit-tested and included in the build; it activates when `LEGAL_DOCUMENTS[type].version` is bumped and a returning account has only an older accepted version (no live version bump was published, so the existing v1.0 consents are unaffected). |
