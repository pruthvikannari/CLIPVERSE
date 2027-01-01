# CLIPVERSE App Guide — Every Screen, Integration and Flow

One page that explains what the app does end to end, and where each setting lives. The same content
powers the in-app **CLIPVERSE Assistant** (the chat button on every screen), so asking it a question
returns these steps.

---

## 1. The pipeline

```
Discover / Sources ──▶ Clipping Jobs ──▶ Clips Library ──▶ Publishing ──▶ Analytics
        │                    ▲
        └──── auto-discover ┘   AI Intelligence reads the same history to show signal + readiness
```

1. **A source is queued** — a one-off URL from Discover, or a channel saved in Sources.
2. **The cloud worker** downloads it, transcribes with Whisper, scores moments with GPT-4o, cuts and
   reframes to 9:16, burns karaoke captions.
3. **Clipping Jobs** shows the live queue.
4. **Clips Library** holds the finished clips and their performance score.
5. **Publishing** sends a clip to YouTube Shorts / TikTok / Instagram Reels / Facebook Reels.
6. **Analytics** reads platform metrics back; **AI Intelligence** shows what the pipeline knows about your clips and what it still needs.

The app only queues work; the **worker** does the heavy lifting. If jobs stay `pending`, the worker
is not running — see [PHONE_SETUP.md](PHONE_SETUP.md#3-deploy-the-247-cloud-worker-servicesworker).

---

## 2. Screen map

| Screen | What it is for | Needs |
| --- | --- | --- |
| **Overview** | Totals, worker-online status, 7-day clips vs published chart, recent jobs | Worker running |
| **Discover** | Paste a public YouTube/Twitch URL or direct video URL; Gaming or General mode; queue it | Worker + AI key |
| **Sources** | Saved channels/URLs with auto-discovery every N hours | Worker + AI key |
| **Clipping Jobs** | Queue with `pending / processing / completed / failed / cancelled`, progress %, retry, cancel | Worker |
| **Clips Library** | Watch clips, 0–100 performance score, queue a clip for publishing with caption | Finished clips |
| **Publishing** | Publishing jobs by status and platform, retry failed uploads | Connected social account |
| **Social Accounts** | Connect YouTube Shorts, TikTok, Instagram Reels, Facebook Reels | OAuth app credentials |
| **Analytics** | Views, engagement, per-platform breakdown | At least one published clip |
| **AI Intelligence** | Clip counts, hook-score average, caption coverage, provider key status and insight readiness | 10+ clips with performance data for recommendations |
| **Clipping Engines** | Primary/fallback engine, quotas, usage, on/off | Admin to change |
| **Notifications** | In-app alerts (clip ready, published, viral, failed, daily summary) | Settings toggles |
| **Connections** | Workspace DB, AI keys, engine keys, social OAuth credentials | Admin to save vault keys |
| **Settings** | Account (switch/sign out), notification toggles, auto-publish, updates | — |
| **Users & Usage** | Invite, promote/demote admins, revoke access, per-creator usage | Admin only |

The mobile tab bar shows **Overview, Discover, Jobs, Clips**; everything else is in the ☰ sheet.

---

## 3. Where things are configured

| Setting | Location | Notes |
| --- | --- | --- |
| Supabase URL + anon key (APK) | GitHub secrets `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Baked into the build; anon key is public |
| Workspace database (own project) | **Connections → Workspace Database** | Encrypted vault, restores on any device |
| AI provider keys (OpenAI, Claude, Deepgram) | **Connections → AI & Transcription Providers** | See [AI_KEYS_SETUP.md](AI_KEYS_SETUP.md) |
| External engine keys (OpenShorts, ClipSDK) | **Connections → Clipping Engines** | Optional adapters |
| Social OAuth credentials | **Connections → Social Media Publishing APIs** | Client ID/secret per platform |
| Social account connections | **Social Accounts → Connect** | One consent per channel |
| Auto-publish + quality threshold | **Settings → Automation** | Threshold 5.0–10.0 |
| Alerts | **Settings → Notifications** | Android push needs Firebase config |
| App updates | **Settings → App updates** | Auto-check after launch + every 6 h; Android locks older builds until the latest APK is installed |

**Security:** vault keys are encrypted with AES-256-GCM (`service_credentials`), writes are
admin-only and audit-logged, and clients are blocked by RLS. The `service_role` key never belongs in
the app, GitHub or a chat.

---

## 4. Keys, in the order you need them

1. **Supabase URL + anon key** — database access (build secrets, or Connections for a workspace).
2. **OpenAI key** — required for transcription + hook scoring; without it no clip is produced.
3. **Social OAuth app** — one per platform you publish to (YouTube/TikTok/Meta).
4. Optional: **Claude** and **Deepgram** for alternate analysis/faster ASR, **OpenShorts/ClipSDK**
   if you use an external engine, **worker URL** for health checks.

---

## 5. Roles and limits

- **Admin** (first account): can save vault keys, change engines, invite/promote/revoke, see
  Users & Usage. The last admin cannot be demoted.
- **Creator**: can queue sources, review clips, publish to their connected accounts; vault keys are
  read-only.
- **Guest**: device-only session; bind Google or GitHub from **Settings → Account** to keep the same workspace on other devices. Signing out before binding loses the workspace.
- **Free plan**: 50 MB per file, storage/media retention quotas, keep-alive and `pg_dump` backups —
  see [SUPABASE_FREE_PLAN_SETUP.md](SUPABASE_FREE_PLAN_SETUP.md). Clips past retention keep analytics
  but cannot be published again.

---

## 6. Common problems, quick answers

| Symptom | First thing to check |
| --- | --- |
| Jobs stay `pending` | Worker offline → Overview status / `GET /health` |
| No clips produced | OpenAI key missing or out of credit (`429`) |
| Publishing fails | Social token expired or app review pending → reconnect in Social Accounts |
| Analytics empty | Nothing published yet, or platform metrics have not synced |
| "Media expired" on a clip | Free-plan retention removed the file; re-run the job |
| Key field is read-only | Signed in as creator; use the admin account |
| "Access revoked" | An admin suspended the account in Users & Usage |

---

## 7. Related guides

- [Phone setup & APK install](PHONE_SETUP.md)
- [AI provider keys](AI_KEYS_SETUP.md)
- [Central auth, workspace DB and vault](CENTRAL_AUTH_SETUP.md)
- [Free-plan limits](SUPABASE_FREE_PLAN_SETUP.md)
- [Architecture](ARCHITECTURE.md) · [Development](DEVELOPMENT.md)
