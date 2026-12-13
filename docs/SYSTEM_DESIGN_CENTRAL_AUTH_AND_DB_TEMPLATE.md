# CLIPVERSE — System Design: Central Auth, Credential Vault & Zero-CLI DB Template

> **Status**: Approved Architecture Design (Phase 15)  
> **Goal**: Allow non-technical users on Android to log into CLIPVERSE immediately, store their own database credentials securely in CLIPVERSE's central database, and provision their own Supabase database with **zero CLI commands**.

---

## 1. Why This Architecture?

Previously, users had to run `supabase db push` or manually apply 5 separate SQL migrations (`0001`–`0005`) before even logging into the app. On an Android phone without a PC, running CLI migrations is not practical.

The new **Dual-Plane Architecture** separates:
1. **Central Control Plane (CLIPVERSE's Supabase)**: Handles user login (Email, Google, GitHub, Guest) and stores each user's encrypted database & service credentials.
2. **User Workspace Data Plane (User's Own Supabase)**: An untouched, clean database template containing only the exact tables, columns, and rows CLIPVERSE needs for clipping, jobs, analytics, and publishing.

---

## 2. High-Level Architecture

```mermaid
flowchart TD
    App["Android APK (React + Capacitor)"]
    Central["CLIPVERSE Central Supabase\n(Auth + Encrypted User DB Credentials)"]
    Provisioner["Central Edge Functions\n(store-user-db / provision-user-db)"]
    MgmtAPI["Supabase Management API\n(POST /v1/projects/{ref}/database/query)"]
    UserDB["User's Own Target Supabase\n(Clean Template: profiles, sources, jobs, clips, analytics)"]
    Worker["24/7 Cloud Worker\n(Reads User DB + Central Vault)"]

    App -->|"1. User logs in"| Central
    App -->|"2. Saves target Supabase URL + Anon Key"| Provisioner
    Provisioner -->|"Encrypts & stores credentials"| Central
    Provisioner -->|"3a. Auto-run SQL template (with one-time PAT)"| MgmtAPI
    MgmtAPI -->|"Creates tables, columns, RLS & seed rows"| UserDB
    App -->|"3b. Or verify manual SQL paste"| Provisioner
    Provisioner -->|"Checks required tables exist"| UserDB
    App -->|"4. Normal app usage (clips, jobs, analytics)"| UserDB
    Worker -->|"Processes jobs 24/7"| UserDB
```

---

## 3. Data Flow (Step-by-Step)

### Step 1: User Logs Into CLIPVERSE Central Database
- The Android APK ships with CLIPVERSE's **Central Supabase URL & Anon Key** baked in at build time (`VITE_CENTRAL_SUPABASE_URL`, `VITE_CENTRAL_SUPABASE_ANON_KEY`).
- Users open the app and immediately see **Sign In** (no setup screen blocking them).
- Central Supabase authenticates the user and creates their `central_users` record.

### Step 2: User Adds Their Own Database Credentials
- Inside **Connections → Workspace Database**, the user enters:
  - **Target Supabase Project URL** (`https://<project-ref>.supabase.co`)
  - **Target Supabase Anon Key** (`eyJ...`)
- The central Edge Function `store-user-db` encrypts the credentials using **AES-256-GCM** (`CENTRAL_ENCRYPTION_KEY`) and stores them in `user_database_credentials` (keyed by `central_user_id`, protected by RLS so users only access their own row).

### Step 3: Zero-CLI Database Template Provisioning
To create the required tables, columns, and initial rows in the user's untouched Supabase project without any terminal/CLI:
- **Path A — One-Click Auto-Provision (Recommended)**:
  - User pastes a temporary **Supabase Personal Access Token** (`sbp_...`) into the setup wizard (never stored permanently — used once in memory and discarded).
  - Central Edge Function `provision-user-db` extracts `<project-ref>` from their URL and sends the single idempotent **User Workspace Template SQL** to `https://api.supabase.com/v1/projects/{ref}/database/query`.
  - All tables, columns, triggers, RLS policies, storage bucket, and default `clipping_engines` / `system_config` rows are created in seconds.
- **Path B — One-Click Copy + Auto-Verify (Fallback)**:
  - User taps **Copy Template SQL** → opens Supabase **SQL Editor** → pastes & clicks **Run**.
  - User taps **Verify Database** → the `verify` action of `provision-user-db` checks that all required tables (`profiles`, `video_sources`, `processing_jobs`, `clips`, `publishing_jobs`, `social_accounts`, `clip_analytics`, `notifications`, `clipping_engines`) are reachable.

---

## 4. Database Schemas

### 4.1 Central Control-Plane (`supabase/migrations/0007_central_control_plane.sql`)
- `user_database_credentials`:
  - `id` (UUID PK)
  - `central_user_id` (UUID FK → `auth.users`, UNIQUE)
  - `target_supabase_url` (TEXT)
  - `target_anon_key_encrypted` (TEXT)
  - `target_anon_key_preview` (TEXT)
  - `schema_version` (TEXT, e.g. `'1.0.0'`)
  - `is_provisioned` (BOOLEAN)
  - `last_verified_at` (TIMESTAMPTZ)
  - `last_error` (TEXT)
  - `workspace_auth_email`, `workspace_password_encrypted`, `workspace_user_id`, `workspace_linked_at` (0008)
  - `created_at`, `updated_at`

### 4.2 User Workspace Template (`supabase/templates/user_workspace_template.sql`)
A single, self-contained, idempotent SQL file combining `0001`–`0006` with only the exact tables, columns, triggers, RLS policies, and seed rows required by CLIPVERSE. It deliberately excludes `0007` (the central credential vault).

---

## 4.3 Implementation status (Phase 15)

| Piece | Status |
| --- | --- |
| Central login (email, Google, GitHub, guest) | Done |
| `0007` credential vault + owner-only RLS | Done |
| `store-user-db` (encrypt/store/get/delete) | Done |
| `provision-user-db` (`auto_provision` via transient PAT, `verify`) | Done |
| Single-file template + copy button + short SQL Editor links (no oversized `?content=` URLs) | Done |
| Cross-device restore of URL/key | Done (vault row is fetched on login) |
| Workspace sign-in (`0008`, `lib/workspace.ts`): app creates/signs into an account in the user's project, password encrypted in the vault | Done |
| Data-plane switch (`lib/db.ts`): sources/jobs/clips read+write in the user's project | Done, **experimental and off by default** |
| Worker + publishing against per-user databases | **Pending — Phase 16** |

---

## 5. Security Guarantees
- Central `CENTRAL_ENCRYPTION_KEY` and `SUPABASE_SERVICE_ROLE_KEY` live **only** in Central Edge Function secrets.
- One-time Supabase Personal Access Tokens (`sbp_...`) are **never** saved to any database table or log.
- User's Target Supabase Anon Key is encrypted at rest in `user_database_credentials` and only decrypted for the authenticated owner's active session.
