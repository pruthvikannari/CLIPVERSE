# Changelog

All notable changes to **CLIPVERSE** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- **Legal compliance, Privacy Policy & Terms system**:
  - Full app-specific **Privacy Policy v1.0** and **Terms & Conditions v1.0** in `apps/web/src/lib/legal/` with configurable operator placeholders (`VITE_LEGAL_*` env vars, documented in `.env.example`), India DPDP Act 2023 / IT Act 2000 / Consumer Protection Act 2019 alignment, actual processor/integration disclosure (Supabase, Vercel, OpenAI Whisper/GPT-4o-mini, optional providers, social platforms, FCM, GitHub, Google Fonts) and no fabricated certifications or operator identities.
  - Public unauthenticated `/privacy` and `/terms` pages plus an in-app legal reader matching the lime-on-black design.
  - Mandatory unchecked acceptance checkbox with clickable document links and validation on email sign-up; blocking acceptance/re-acceptance gate for Google/GitHub/guest and returning users (`App.tsx`, `AuthContext.tsx`, `LegalAcceptanceGate.tsx`).
  - Migration `0011_legal_compliance.sql`: `legal_documents` version catalogue (public read, admin write) and append-only `user_legal_consents` ledger (owner SELECT/INSERT RLS only; user ID, doc type/version, status, method, UTC timestamp; unique per user/document/version; cascade delete with account).
  - **Settings → Legal & Privacy** center (`LegalPrivacyPanel.tsx`): current status, document readers, About CLIPVERSE, acceptance history, functional privacy preferences (push notifications, automatic update checks), **Request My Data**, **Delete My Account** (typed confirmation + retained-copy disclosure), privacy support contact and pre-filled privacy concern reporting.
  - New JWT-protected Edge Function `account-privacy` (`supabase/functions/account-privacy/`): JSON data export excluding secrets; self-service deletion with last-admin guard, storage cleanup for clip/thumbnail/report files, problem-report erasure, cascade auth deletion, audit logging and honest failure handling.
  - `docs/LEGAL_COMPLIANCE.md` (architecture, consent flows, security audit, gaps, deployment runbook) and 11 new legal unit tests (101 web tests total).
  - Live deployment verified (2026-12-31): Vercel production legal pages (`/privacy`, `/terms`), Google OAuth app published **In production** with Supabase Google provider enabled, live Google sign-in legal gate + consent recording, Settings → Legal & Privacy Accepted state, **Request My Data** JSON export, consent-ledger RLS append-only checks, and disposable-account self-service deletion through the deployed `account-privacy` function (2 storage objects removed, auth user deleted, post-delete export 401). Operator entity/address/officer placeholders still require owner-provided values and legal review.
  - **Legal update popup (2027-01-01)**: returning users whose accepted Privacy Policy or Terms & Conditions version is outdated now see a formal **Legal update** popup (blocking gate variant) naming only the changed document(s), showing `Version old → new`, effective date, user-facing **What changed** bullets from `changeSummary` in `lib/legal/config.ts`, **Read updated …** in-app reader button and **Open public page** link to `/privacy` or `/terms`, plus the mandatory checkbox and **Accept update & continue** action. Newly added document entries display a **New** badge. `pendingLegalUpdates()` in `lib/legal/consent.ts` derives changed docs and previous versions; 12 legal tests (102 web tests total) and production build pass.
- **Forced Android update gate & latest-only APK downloads (2027-01-01, version 0.2.7)**:
  - Installed Android builds older than the latest published release are blocked by a non-dismissible **Update required to continue** screen (`ForcedUpdateModal.tsx`) showing installed → latest version, a direct **Download latest** button for the newest APK, **Check again**, and **Exit app**; hardware back exits the app instead of bypassing the lock, and the app shell/modals are not rendered until the update is installed.
  - `isForceUpdateRequired()` + `parseCachedRelease()` in `lib/updates/core.ts`: Android-only enforcement, cached latest release metadata (`cv_update_cached_release`) so the lock persists across offline relaunches, immediate/periodic/foreground checks on Android that ignore the optional auto-check toggle, and latest-APK selection by highest semver.
  - `startApkDownload()` opens the selected latest release asset in the system browser on native Android for reliable APK downloads. Root package version bumped to `0.2.7`; the Android workflow now deletes older APK assets from `debug-latest` after publishing so only the newest APK remains.
  - Unit tests added for forced-update platform/version logic and cached release parsing (web total **106 tests**); local `pnpm type-check`, `pnpm test` and production web build pass. Merged via PR #8 (`98ef390`); Android workflow run `53153304852` published `CLIPVERSE-debug-v0.2.7.apk` and pruned all older APK assets from `debug-latest` (final release has exactly one asset; direct URL returns HTTP 200 `application/vnd.android.package-archive`); production web bundle `assets/index-BMdby6j8.js` includes the new update-gate markers.
- **Guest account binding**: a guest can link Google or GitHub from **Settings → Account** (`supabase.auth.linkIdentity`) to keep the same account, workspace and clips on other devices. Requires Manual Linking to be enabled in the Supabase project. Added actionable errors for disabled manual linking and identities already linked elsewhere.
- **Dashboard visual refresh**: weekly charts use Monday–Sunday ordering and rounded bars; System Status entries open related settings; workspace identifiers and anon keys are hidden and guest sessions show Guest.
- **Android launcher icon**: updated the launcher icon source, web icons and in-app logo to the supplied glowing play mark, with a black adaptive-icon background.
- **Assistant navigation & mobile tab bar**: removed the mobile "More" tab, restored the AI Assistant as a lime-outline nav item in the sidebar and mobile sheet with an active glow, and moved the assistant dialog mount into `AppShell`.
- **Skeleton loading states across the app**: new `components/ui/Skeleton.tsx` primitives (`Skeleton`, `SkeletonText`, `SkeletonStatCard/Grid`, `SkeletonList`, `SkeletonToggleRows`, `SkeletonChart`, `SkeletonCard`, `LoadingRegion`) with a shared fade/glow `.skeleton` animation. Overview, Jobs, Clips, Publishing, Sources, Social Accounts, Analytics, Notifications, Users, Connections, Settings, Engines and AI Intelligence now paint layout-shaped placeholders instead of spinners, and the app boot screen mirrors the real shell. Each region is `role="status"` with `aria-busy`, decorative boxes are `aria-hidden`, and `prefers-reduced-motion` freezes the glow.
- **Real AI Intelligence dashboard**: the page now counts your clips, average hook score, caption coverage and scored clips from the database, reads provider key status from the encrypted vault, and shows honest insight readiness (0/10 scored clips) instead of sample recommendations and a permanent "Awaiting API credentials" badge.

### Fixed
- **Settings and Connections flashed default values**: toggles briefly showed built-in defaults and every credential card flashed "Disconnected" before the vault responded. Both screens now hold skeleton rows until the first response resolves.
- **Notifications showed "No Notifications" before loading**: `NotificationContext` now exposes `isLoading`, so the empty state only appears when the list is genuinely empty.
- **Assistant launcher covered the mobile tab bar**: it now sits above the tab bar using `bottom: calc(5.25rem + safe-area-inset-bottom)` on phones and keeps `bottom-6` on desktop.
- **Social Accounts always warned about missing OAuth configuration**: the warning is now only shown when a connect attempt actually fails; otherwise the panel explains the consent flow.
- **Jobs and Clips re-flashed their skeleton on refreshes**: background/realtime refreshes update data in place instead of returning to the loading state.

### Changed
- **Platform metadata is shared**: Publishing and Social Accounts read labels, colours and docs links from `lib/platforms.ts`, replacing duplicated raw Tailwind palette classes (`text-red-400`, `text-pink-400`, …) with the status/brand tokens.
- **Charts use the design tokens**: `lib/chartTheme.ts` centralises the palette, axis colour and tooltip styling used by Overview and Analytics; no more hardcoded chart hex.
- **Small type and colour cleanup**: a new `ink` token replaces repeated `text-[#0A0B05]`, and 10px labels are raised to 11px for phone legibility.

---

## [0.2.5] - 2026-12-13

### Fixed
- **"Open CLIPVERSE template in SQL Editor" opened a broken page**: the assistant still embedded the whole ~58 KB workspace template in the URL (`?content=…`), which encodes to roughly 300 KB. Android drops intents that large, so the browser showed a truncated address instead of the Supabase SQL Editor. The topic now shows a one-tap **Copy template SQL** action plus short links (SQL Editor, new project, API settings, template file), and its steps say to paste and press **Run**.
- **`workspaceTemplateEditorUrl()` guard**: the shared helper only prefills the editor when the encoded SQL is under 6 KB. Above that it returns the plain SQL Editor URL, so no screen can build an oversized link again. A unit test asserts the full template never ends up in a URL.

### Changed
- **Connections → Workspace Database** now leads with **Copy Template SQL** and pairs it with a plain **Open SQL Editor** link and a **Template file** link; clipboard-blocked copy explains the fallback instead of pointing at the removed prefill link.
- **Docs**: README, `docs/CENTRAL_AUTH_SETUP.md`, `docs/ROADMAP.md` and the central-auth system design describe the copy-and-paste flow instead of a prefilled link.
- **Version**: `0.2.5` — APK asset `CLIPVERSE-debug-v0.2.5.apk`.

---

## [0.2.4] - 2026-12-13

### Added
- **Whole-app knowledge base in the CLIPVERSE Assistant**: the in-app assistant (formerly "Setup Assistant") now knows every screen and integration, not just the initial Supabase setup. New topics cover the app tour and screen map, YouTube/TikTok/Instagram/Facebook connections (scopes, redirect URI, app review, sandbox limits), publishing failures and token expiry, clips/captions/scores and media retention, sources and auto-discovery, gaming mode, jobs stuck pending and worker troubleshooting, analytics and performance scores, account switching and guest recovery, notifications, the workspace data plane, app updates, admin roles and revocation, hook scoring and auto-publish thresholds, and where keys/data are stored.
- **`docs/APP_GUIDE.md`**: one-page guide to every screen, the clipping pipeline, every configuration location, the order keys are needed in, roles/limits and a common-problems table. Linked from the README.
- **79 automated tests** (was 46): table-driven routing tests assert that 35 representative questions — from "connect youtube" to "promote someone to admin" — resolve to the correct topic, and off-topic questions still fall through to the refusal.

### Changed
- **Assistant UI copy**: launcher, welcome message, header and placeholder now say "CLIPVERSE Assistant" and invite questions about any screen. The default suggestions start with the app tour, AI keys, database template and Supabase credentials.
- **`connect-platforms` topic** no longer owns the bare platform names, so "connect youtube" answers with the YouTube steps instead of the generic OAuth overview.
- **Version**: `0.2.4` — APK asset `CLIPVERSE-debug-v0.2.4.apk`.

---

## [0.2.3] - 2026-12-13

### Fixed
- **Setup Assistant answered "how to configure api key" with the Supabase URL steps**: the generic keywords `api key` / `api keys` belonged to the *Find the Supabase URL and anon key* topic, so every AI-key question hit the database guide. They now belong to a dedicated topic, and the Supabase topic keeps its specific phrases (`supabase api key`, `anon key`, `project url`).

### Added
- **AI provider key topic in the Setup Assistant**: "Add AI provider keys for the clipping engine" explains where each key goes (OpenAI for Whisper + GPT-4o, optional Claude/Deepgram, engine keys for OpenShorts/ClipSDK), that keys are encrypted in the vault and never in the APK, and that the worker reads the vault first and `OPENAI_API_KEY` second. It is also one of the assistant's default suggestions.
- **"Add your AI key" call-to-action on Clipping Engines** linking straight to Connections → AI & Transcription Providers.
- **`docs/AI_KEYS_SETUP.md`**: end-to-end guide — which key does what, creating the OpenAI key, pasting/saving/testing it as Admin, how the worker resolves it, a troubleshooting table (401, 429, read-only field, missing `manage-secrets`, changed `ENCRYPTION_KEY`) and the security rules. Linked from the README and `docs/PHONE_SETUP.md`.

### Changed
- **Version**: `0.2.3` — APK asset `CLIPVERSE-debug-v0.2.3.apk`.

---

## [0.2.2] - 2026-12-13

### Fixed
- **App no longer crashes right after signing in**: `initCapacitorPlugins()` called `PushNotifications.register()` once a user id existed. In an APK built without `google-services.json`, that call reaches `FirebaseMessaging.getInstance()`, which throws `IllegalStateException: Default FirebaseApp is not initialized`; Capacitor rethrows plugin exceptions as an uncaught `RuntimeException`, so the Android process was killed on the first screen after login. Push registration is now behind `VITE_PUSH_ENABLED` (default `false`, set in the Android workflow), and the helper explains how to turn it on once Firebase is configured.

### Added
- **Live password strength meter** on the Create account screen: a four-segment gauge labels the password **Weak / Medium / Strong** as you type and a checklist shows which rules are still missing (8+ characters, lowercase, uppercase, number, symbol). Sign-up is blocked with a plain-language message listing the remaining rules, so the server never rejects the password after the fact.

### Changed
- **Sign-up copy**: the heading subtitle is now "Free to start — no card required." and the note under the form no longer mentions enabling Supabase providers. It reads "Free to start. Sign up with email, Google or GitHub, or try a guest account — switch whenever you like."
- **Version**: `0.2.2` — APK asset `CLIPVERSE-debug-v0.2.2.apk`.

---

## [0.2.1] - 2026-12-13

### Fixed
- **Android debug APK installs as an update again**: the `ANDROID_DEBUG_KEYSTORE_BASE64` secret could not be decoded, so every CI build silently fell back to a freshly generated ephemeral debug key. Android refuses to install an update signed by a different key ("App not installed"), and since no two builds shared a certificate the app could never be updated in place. The keystore secret is now a valid PKCS#12 keystore, and the workflow prints the APK's signing certificate so a changed key is visible in the build log.
- **Release notes explain install failures**: the `debug-latest` body now carries the APK's SHA-256 and states that the asset must be installed directly (not extracted from the workflow-artifact ZIP), that a one-time uninstall is needed when the phone still holds a build signed with the old key, and that "Install unknown apps" must be allowed.

### Changed
- **Icon now uses the supplied artwork**: `apps/web/native/icon-source.png` (green squircle, glowing white play mark) is the new design source. `apps/web/scripts/generate-icons.mjs` decodes it, extracts the white glyph for the adaptive foreground, and area-average resamples it into every launcher icon (48–192 px), round icon, adaptive foreground (108–432 px), all 11 splash screens and the web icons (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`). `public/icon.svg` and the in-app `Logo` were recoloured to match. No image library is required locally or in CI.
- **Version**: `0.2.1` — APK asset `CLIPVERSE-debug-v0.2.1.apk`.

---

## [0.2.0] - 2026-12-13

### Added
- **New app icon everywhere**: the purple/blue placeholder mark is replaced by the green squircle with the white play shape. `apps/web/public/icon.svg` is the design source; `apps/web/scripts/generate-icons.mjs` rasterises launcher icons (48–192 px), adaptive foregrounds, round icons, all portrait/landscape splash screens and the web icons (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) with signed-distance rendering and a built-in PNG encoder — no image libraries needed. Because `apps/web/android/` is generated by `cap add android` and gitignored, the assets live in `apps/web/native/android/res/` and both APK workflows now copy the whole tree (`cp -R native/android/res/.`). Added a web manifest, an adaptive-icon gradient background, and the in-app `Logo` now uses the same green squircle instead of the old lime disc.
- **CI: APKs and Edge Functions actually publish from `develop`**: the debug APK publish step was gated to `main`/manual runs, so `develop` builds only became 30-day artifacts and `debug-latest` kept `v0.1.0`. It now publishes from both long-lived branches (`CLIPVERSE-debug-v0.2.0.apk`). The Edge Function workflow gained a `push` trigger (a `workflow_dispatch` workflow is only offered in the UI once it exists on the default branch) and passes `--yes`, since the Supabase CLI refuses to confirm secret writes and deploys when stdout is not a terminal. The workflow also creates `ENCRYPTION_KEY` when the project has none — the central project had no Edge Function secrets at all, so the vault could never encrypt a key.
- **Workspace database linking (Phase 16 groundwork)**: `0008_workspace_account_link.sql` adds `workspace_auth_email`, `workspace_password_encrypted`, `workspace_user_id` and `workspace_linked_at` to the vault. `store-user-db` gained a `link_workspace` action and returns workspace secrets only to the owning user. `apps/web/src/lib/workspace.ts` creates or signs into an account inside the user's own Supabase project, keeps the session under its own storage key, and `AuthContext` restores it silently after the central login.
- **Data-plane switch**: `apps/web/src/lib/db.ts` (`db()`) routes sources, clipping jobs and clips to the linked workspace project; publishing rows, analytics, engine settings, notifications and admin reports stay on the central project. The Connections screen exposes it as an **experimental**, default-off toggle that states the worker limitation.
- **Version**: `0.2.0` — APKs now publish as `CLIPVERSE-debug-v0.2.0.apk`, so a new build is distinguishable from the previous asset.
- **Central Auth + Credential Vault (Phase 15)**: Users can now log into CLIPVERSE immediately via Central Supabase (no setup screen blocking), then add and encrypt their own Target Supabase URL + Anon Key in the Connections screen.
- **Zero-CLI Database Provisioning**: `supabase/functions/store-user-db` encrypts and stores user DB credentials (AES-256-GCM). `supabase/functions/provision-user-db` auto-creates all required CLIPVERSE tables, columns, triggers, RLS policies, and seed rows in the user's target Supabase project via the Management API (one-time PAT, never stored). The `verify` action of the same function checks table readiness.
- **User Workspace Template**: `supabase/templates/user_workspace_template.sql` — a single idempotent SQL file combining migrations 0001–0006, pasteable into Supabase SQL Editor or auto-applied via one-tap provisioning.
- **One-tap template link**: the Connections screen and the Setup Assistant both open Supabase's SQL Editor with the whole template pre-filled (`?content=` deep link), so a user only presses **Run** — no migrations, no CLI. `lib/workspaceTemplate.ts` is the single source for the SQL, the prefilled link and the raw-file URL.
- **GitHub Actions function deploy**: `.github/workflows/supabase-functions-deploy.yml` deploys the Edge Functions from the Actions tab, so setup needs no local Supabase CLI.
- **Frontend `WorkspaceDbProvisioner.tsx`**: Save target DB credentials, one-tap template install with Supabase PAT (never stored), prefilled SQL Editor template link, copy template SQL to clipboard, verify all required tables exist.
- **Auth error handling**: provider-not-enabled, unsupported-provider, OAuth callback failed,
  invalid redirect URI, and auth-email rate-limit errors now map to actionable guidance
  instead of raw Supabase text (`lib/authErrors.ts`, `lib/oauth.ts`).
- **Email signup redirect**: `signUp()` passes explicit `emailRedirectTo`
  (`clipverse://auth-callback` on Android, `window.location.origin` on web) so confirmation
  links never fall back to `localhost:3000`.
- **Global error boundary**: catches rendering errors, shows a friendly CLIPVERSE screen
  with "Try again" / "Return to sign in", app version and build commit, and safe diagnostics
  only (no secrets or tokens). Async startup calls (`fetchProfile`,
  `saveConnectionForAccount`, `NotificationProvider`, `initCapacitorPlugins`) catch errors
  safely so a missing optional table never crashes the app.
- **Forgot password flow**: email input with format validation, `resetPasswordForEmail()` with
  native/web redirect URL, generic "If an account exists…" response, recovery screen with
  new-password + confirm (min 8 chars), `updateUser({password})`, expired/invalid/already-used
  link handling.
- **Resend confirmation email**: button with 60s client-side cooldown, disabled while sending,
  generic success, "already confirmed" guidance, and rate-limit guard.
- **Auth email rate limit**: Edge Function `supabase/functions/auth-email-guard/index.ts` plus
  migration `0006_auth_email_rate_limits.sql` — 10 requests per recipient per rolling 24-hour
  period for `password_reset`, `email_confirmation`, `email_confirmation_resend`. SHA-256 hash
  of the email (never raw), atomic DB increment, RLS deny-all for normal users.
- **Setup Assistant knowledge**: new topics for enabling Google, enabling GitHub, enabling
  anonymous (guest) sign-in, configuring redirect URLs (`clipverse://auth-callback`,
  `localhost:3000`, production domain), and authentication email daily limit.
- **Versioned Android artifacts**: debug and signed release APKs now use
  `CLIPVERSE-<type>-v<root-package-version>.apk`; the app update checker follows the
  versioned debug asset.
- **Contact placeholder**: README includes a clearly marked support email placeholder for suggestions, questions, bug reports, security concerns, and complaints.
- **Responsible-use documentation**: README now clearly explains user data ownership, credential protection, backups, copyright/platform compliance, AI review requirements, and the software-as-is limitation of liability.
- **Gameplay clipping and post-publish scoring**:
  - Discover now offers Gaming Highlights and General Clips modes, with an optional game title.
  - Public video URLs are routed through `yt-dlp` where supported; direct URLs are accepted only when they return a video MIME type. DRM and private-content bypassing is not attempted.
  - Gaming highlight detection emphasizes clutch plays, wins, eliminations, reactions, fails and decisive moments.
  - Migration `0005_gameplay_and_performance_scoring.sql` adds job content mode, game title, analytics-triggered 0–100 performance scores and score timestamps.
  - The worker records a publish baseline and periodically syncs available YouTube, TikTok and Meta metrics; the Clips Library displays the resulting score.
- **Three sign-in options**:
  - Login and Create Account now offer **Google**, **GitHub** and **guest** (Supabase anonymous) buttons alongside email & password.
  - Android OAuth opens the system browser (`@capacitor/browser`) and returns through the `clipverse://auth-callback` deep link, because Google blocks OAuth in embedded WebViews. The web build uses a PKCE redirect.
  - `AuthContext` exposes `authProvider`/`isGuest`, and provider, guest and redirect failures map to actionable guidance instead of raw Supabase text (`lib/authErrors.ts`).
- **Per-account workspace credentials**:
  - New `supabase/migrations/0004_account_connections.sql`: `user_connections` stores the project URL + publishable anon key per account, owner-only through RLS, with https/length checks; `handle_new_user()` now derives names and avatars from OAuth metadata and gives guests a readable fallback.
  - The app mirrors the connection on the device and reports whether it reached the account (`AccountPanel`).
- **Settings → Account**: provider/role badges, avatar, workspace ref, masked anon key, credential sync status, a guest-data warning, **Switch account**, and **Sign out** with a confirmation dialog.
- **In-app update checker**:
  - Build metadata (`__APP_VERSION__`, `__BUILD_COMMIT__`, `__BUILD_NUMBER__`, `__BUILD_TIME__`) is injected by Vite.
  - Checks the public `debug-latest` GitHub release shortly after launch, every 6 hours, on foreground, and from **Settings → App updates**; compares commit prefixes with an asset-timestamp fallback.
  - A dismissible banner appears only when a newer build exists; the Settings card shows the installed version/commit, auto-check toggle, last-check time and APK download link.
  - The Android workflow now bumps `versionCode` from the run number (so Android installs the APK as an update) and writes `Commit: <sha>` into the release body.
- **Tests**: first `apps/web` Vitest suite (19 tests) covering release parsing/comparison, relative time and auth-error mapping; `pnpm --filter @clipverse/web test` is wired into the workspace.
- **Docs**: README login/update features, `docs/SUPABASE_FREE_PLAN_SETUP.md` section 4 (Google/GitHub/guest + redirect URLs), `docs/PHONE_SETUP.md`, `docs/ARCHITECTURE.md` (§2.5/§2.6) and `ACCESSIBILITY.md`.

### Changed
- **Setup Assistant**: the "Build and download the APK" topic is removed from the curated knowledge base and from the default suggestions; the assistant now opens with template-database, connection and worker topics only. "Create the Supabase database" became **"Create database from template"** with the prefilled SQL Editor link and the raw template URL.
- `supabase/migrations/0007_central_control_plane.sql`: the central credential vault now lives in the normal migration history (applied by `supabase db push`), is idempotent, and is deliberately excluded from the user workspace template.
- `supabase/config.toml`: anonymous sign-ins enabled; Google/GitHub provider stubs documented; `store-user-db`, `provision-user-db` and `auth-email-guard` registered with `verify_jwt = true`.
- `detectSessionInUrl` is now `true` with `flowType: 'pkce'` so OAuth returns complete a session; device storage still overrides build-time Supabase config.
- `docs/ARCHITECTURE.md` no longer claims Next.js or S3; it records React + Vite + Capacitor and Supabase Storage only.
- **Public availability (Creator self-signup)**:
  - New `supabase/migrations/0002_public_access_and_admin_controls.sql`: one-shot `bootstrap_admin` marker, suspension metadata, audited role/status changes, last-admin lockout guard, and `admin_user_usage()` / `admin_platform_totals()` reporting functions.
  - App login screen now has a **Create Account** tab (`AuthContext.signUp`), with email-confirmation handling.
  - `supabase/config.toml`: public signup enabled (`[auth]` + `[auth.email]`).
- **Admin controls**:
  - `UserManagementPage` rebuilt as **Users & Usage**: per-user clip count, job count, published count, last sign-in, per-platform breakdown (YouTube Shorts / TikTok / IG Reels / FB Reels) and platform totals. Aggregate counts only — connected handles and tokens are never exposed.
  - Revoke/restore access with an in-app confirmation dialog. Suspension blocks every table and storage object through RLS, and a revoked user sees a dedicated "Access revoked" screen.
  - New Edge Function `admin-user-actions` (`suspend` / `reactivate` / `delete`) also bans the account at the auth level so already-issued tokens stop working; the app degrades gracefully to the DB policy if it is not deployed.
- **Setup Assistant chatbot**: floating in-app assistant (`components/SetupAssistant.tsx`) backed by a curated knowledge base (`lib/assistant/knowledge.ts`). It answers only CLIPVERSE setup/troubleshooting topics and explicitly refuses everything else, including prompt-injection attempts. No API key, no cost, no data leaves the device.
- **Engineering Governance**:
  - Added permanent Section 10 (`SESSION HANDOVER PROTOCOL`) to `AGENTS.md` and created `docs/SESSION_HANDOVER.md`.
  - Added `docs/PHONE_SETUP.md` covering Supabase setup, GitHub Actions APK builds, 24/7 worker deployment, and cost breakdown.
- **Monorepo & Shared Packages**:
  - `pnpm-workspace.yaml`, `package.json`, `turbo.json`, `packages/config`, `packages/shared`.
- **Android-Ready Frontend (`apps/web`)**:
  - Switched `apps/web` to React + Vite + Tailwind CSS + Capacitor 7 (`app.clipverse.android`) for native Android APK builds.
  - Built complete dark-themed 14-page mobile dashboard (Overview, Discover, Sources, Clipping Jobs, Clips Library, Publishing, Social Accounts, Analytics, AI Intelligence, Clipping Engines, Notifications, Connections, Settings, User Management) plus Setup and Login screens.
  - Built AI-assisted API & Database Connection Manager (`ConnectionsPage.tsx`) with masked credential previews, connection tests, and interactive setup guides.
  - Added Capacitor StatusBar, Network offline detection, and Push Notification token registration (`src/lib/capacitor.ts`).
- **Supabase Database, RBAC & Edge Functions (`supabase/`)**:
  - `0001_initial_schema.sql`: Complete schema, first-admin initialization trigger, role escalation prevention, RLS policies, private `clipverse-media` storage bucket, and backend-only `service_credentials` vault table.
  - `supabase/config.toml`: Disabled public signups (invite-only auth).
  - Edge Functions: `invite-user`, `manage-secrets` (AES-256-GCM encrypted vault + live endpoint validation), `oauth-connect`.
- **24/7 Cloud Worker & Adapters (`services/worker`)**:
  - Modular clipping engine adapter contract + `NativeClippingEngine` (FFmpeg 9:16 reframe, audio normalization, Whisper transcription, GPT-4o highlight scoring, SRT burn-in, SHA-256 deduplication) + honest external placeholders (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`).
  - Official social publishing adapters (`YouTubeShortsPublisher`, `TikTokPublisher`, `InstagramReelsPublisher`, `FacebookReelsPublisher`).
  - Autonomous worker loop with atomic job locking, stale lock recovery, retries, YouTube RSS discovery sweep, FCM push dispatcher, `/health` HTTP server, `Dockerfile`, and Vitest unit tests (`src/__tests__/worker.test.ts`).
- **GitHub Actions CI/CD (`.github/workflows/`)**:
  - `ci.yml`, `android-debug.yml`, and `android-release.yml` for cloud TypeScript checks, worker unit tests, and Android Debug/Release APK compilation and GitHub Releases publishing.

- **Lime-on-black design system**:
  - `apps/web/tailwind.config.js`, `apps/web/index.html` and `apps/web/src/index.css` rebuilt around a single lime accent (`#C6F63C`) on near-black surfaces, `Inter Tight` display typography with tight tracking, pill-shaped controls and glowing rounded cards.
  - New `components/brand/Logo.tsx` wordmark (`CLIP ▸ VERSE`) used by the shell and the login screen.
  - `AppShell` now has a desktop sidebar plus a mobile bottom tab bar (Overview, Discover, Jobs, Clips, More) and an "All sections" sheet; legacy `brand-purple*` tokens were remapped to lime so no screen can fall back to violet.
  - `LoginPage`, `OverviewPage` and the shared `ui` primitives (`StatCard`, `PageHeader`, `Badge`, `EmptyState`, `Section`) rewritten to the new language.
- **Admin promotion**:
  - Any active admin can promote a Creator to admin (and demote them again) from **Users & Usage** with the shield action. Promotion is a plain `profiles` update guarded by RLS + the existing `prevent_role_escalation()` trigger, so it is audited and cannot be used for self-escalation by a Creator.
  - A promoted admin can sign in on a second phone and see the same platform stats and processing state. The last active admin still cannot be removed.
- **Supabase Free-plan guardrails** (`supabase/migrations/0003_free_plan_guardrails.sql`):
  - 50 MB per-file storage cap and MIME allowlist on `clipverse-media`; per-user and global storage-budget trigger with human-readable errors; `admin_storage_usage()` reporting.
  - Retention columns (`storage_path`, `thumbnail_storage_path`, `media_purged_at`) and a `housekeeping()` function for old notifications and stale rows.
  - Worker sweep (`services/worker/src/services/retention.ts`): media objects older than the retention window are deleted and stamped, while clip rows and publishing history are kept so analytics stay correct. Runs every 15 minutes alongside an hourly DB housekeeping pass.
  - `admin_user_usage()` now reports `storage_bytes`.
- **Free-plan operations**:
  - `.github/workflows/supabase-keepalive.yml` pings the project daily so it does not pause after 7 idle days.
  - `.github/workflows/supabase-backup.yml` runs a weekly `pg_dump` and stores it as a 90-day artifact (replaces the paid backup add-on).
  - `docs/SUPABASE_FREE_PLAN_SETUP.md`: quotas, ordered migration steps, key placement, Edge Function deploys, `ENCRYPTION_KEY`, SMTP options, keep-alive, backups, verification SQL and troubleshooting.

- **Repository presentation & walkthrough media**:
  - README now carries live shields.io badges for CI status, stars, forks, open issues and last commit, so the public page reflects GitHub itself instead of a hand-written snapshot.
  - New `.github/workflows/demo-video.yml` records the real Setup Assistant UI with Playwright (phone viewport, tutorial captions), converts it to MP4 with FFmpeg, and publishes it to the `demo-latest` release with a poster frame. `scripts/demo/record-setup-assistant.cjs` is the recorder.
  - The APK, keep-alive and backup workflows accept either `VITE_SUPABASE_*` or the older `SUPABASE_*` secret names, so one configured pair is enough.
  - The workflow also builds an inline GIF (`setup-assistant-demo.gif`, ~2 MB) and fails the run if the encoded GIF cannot be decoded or samples as a blank frame, so the README preview can never silently break.

- **License & accessibility**:
  - `LICENSE` (MIT) and `license: MIT` in every workspace `package.json`; README now states the license instead of "pending".
  - `ACCESSIBILITY.md`: measured contrast table for every text token, implemented features, known gaps (focus trap, 32 px icon targets, colour-only charts, no axe CI) and a verification checklist.
  - Contrast fixes: `text.muted` moved to `#82828B` (4.68–5.23:1, AA), placeholders and small helper text no longer use the 2.3:1 disabled colour.
  - `prefers-reduced-motion` support, a **Skip to content** link, labelled `<nav>` landmarks, `Escape`/`aria-modal` on the assistant dialog, and `user-scalable=no` removed so browser zoom works.

### Changed
- Documentation accuracy: the README tech-stack table now matches the implementation (React 18 + Vite + Capacitor, Supabase, Postgres job locking, FFmpeg/Whisper/GPT-4o), and the "Open to everyone" feature no longer claims email confirmation is required.
- `docs/ARCHITECTURE.md` and `docs/DEVELOPMENT.md` no longer describe Redis/BullMQ, Next.js or S3 as the active stack; jobs are claimed from Postgres with `FOR UPDATE SKIP LOCKED`.
- `.env.example` reduced to the variables the code actually reads (`VITE_SUPABASE_*`, worker `SUPABASE_*`, `ENCRYPTION_KEY`, `OPENAI_API_KEY`, `SUPABASE_DB_URL`); OAuth client secrets live in the encrypted vault, not `.env`.
- Role vocabulary unified on `admin` everywhere (database check constraint, helper `public.is_admin()`, Edge Functions, RLS policies and UI). Nothing above a normal admin is described in this public repository.
- `UserManagementPage` copy no longer frames platform ownership as a single privileged account; it explains that admins can be promoted from any phone.
- Chatbot knowledge base extended and re-worded: free-plan limits, storage-full, email confirmation, and "how do I add another admin?".

### Fixed
- **Public-signup privilege escalation (security)**:
  - The 0001 signup trigger trusted `raw_user_meta_data->>'role'`, which the client controls. With signups open, `POST /auth/v1/signup {"data":{"role":"admin"}}` would have created an Admin. Roles are now assigned server-side only; privileged roles are applied afterwards by service-role Edge Functions.
  - The "first profile becomes Admin" rule re-armed itself whenever `profiles` was emptied (delete every user → next registrant becomes admin). A one-shot `platform_settings.bootstrap_admin` marker now makes it happen exactly once.
  - `notifications` and the `clipverse-media` storage bucket previously ignored `is_active`, so a suspended account could still read them. Both now require an active account.
  - An Admin can no longer demote or suspend the last active Admin (lockout guard), and every role/status change is written to `audit_logs`.
- **CI / APK pipeline (first cloud execution)**:
  - `pnpm-lock.yaml` was never committed, so `actions/setup-node` with `cache: 'pnpm'` aborted every workflow with `Dependencies lock file is not found`. Lockfile generated and committed; all workflows now use `pnpm install --frozen-lockfile`.
  - pnpm 12 hard-fails with `ERR_PNPM_IGNORED_BUILDS` for unapproved postinstall scripts. Declared `allowBuilds: esbuild: true` in `pnpm-workspace.yaml` (settings moved out of `package.json`).
  - `.github/workflows/android-debug.yml` was not valid YAML: the heredoc writing `res/values/styles.xml` was un-indented and terminated the `run: |` block, so GitHub registered the workflow with zero jobs and every run failed in 0 s. Theme XML now lives in `apps/web/native/android/res/values/styles.xml` and is copied by the workflow.
  - `android-actions/setup-android@v3` ran `sdkmanager tools`, a package Google no longer serves (`Failed to find package 'tools'`). Migrated to `@v4`; `actions/setup-java@v4` → `@v5`.
  - `apps/web` was missing the `@clipverse/config` devDependency, so `tsc` could not resolve the shared `tsconfig.base.json`.
  - Added `apps/web/src/vite-env.d.ts` so `import.meta.env` is typed (`TS2339` on `VITE_SUPABASE_*`).
- **Android debug APK signing**: `android-debug.yml` now decodes a stable debug keystore from
  `ANDROID_DEBUG_KEYSTORE_BASE64` (GitHub secret) into runner temp, builds with that keystore,
  and deletes the temp file after the build. This means debug APKs can be installed over
  previous versions without uninstalling. Release signing remains separate via
  `ANDROID_KEYSTORE_BASE64` etc. APK updates still require Android user confirmation.

### Pending Execution / External Credentials
- Signed **release** APK (pending `ANDROID_KEYSTORE_BASE64` / key alias / passwords secrets).
- Live Supabase deployment & OAuth app approvals (YouTube, TikTok, Meta).

---

## [0.1.0] - 2026-11-24

### Added
- **Repository Architecture & Governance**:
  - `AGENTS.md` containing strict engineering rules, conventional commit guidelines, and AI collaboration policies.
  - `.editorconfig` for consistent formatting across development environments.
  - Comprehensive `.gitignore` covering Node, pnpm, Python, build artifacts, environment files, and video media temp caches.
- **Community Standards & GitHub Workflow**:
  - `CODE_OF_CONDUCT.md` based on Contributor Covenant v2.1.
  - `CONTRIBUTING.md` defining branching rules, commit standards, and pull request procedures.
  - `SECURITY.md` establishing vulnerability disclosure policies and contact guidelines.
  - GitHub issue templates for bug reports and feature requests.
  - GitHub pull request template with engineering checklist.
- **Technical Documentation**:
  - `docs/ARCHITECTURE.md` outlining system architecture, data flow, pipeline stages, and security models.
  - `docs/DEVELOPMENT.md` providing prerequisites, setup steps, directory layout, and development guidelines.
  - `docs/ROADMAP.md` tracking phase breakdown, deliverables, and milestone priorities.
- **Configuration & Environment**:
  - `.env.example` comprehensive template covering databases, auth, cloud storage, Redis queues, AI models, and social APIs.
  - `README.md` full repository documentation and overview.
