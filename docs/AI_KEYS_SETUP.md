# AI Provider Keys for the Clipping Engine

This guide covers **one thing**: where the AI provider keys (OpenAI, Anthropic, Deepgram) go, so the
clipping engine can transcribe a video, find hooks and generate clips.

> **Not this guide:** the Supabase `Project URL` + `anon` key are database settings and live in
> **Connections → Workspace Database** (and in the APK build secrets). They never go where the AI keys go.
> See [CENTRAL_AUTH_SETUP.md](CENTRAL_AUTH_SETUP.md) for those.

---

## 1. Which key does what

| Provider | Key name in the app | Used for | Required? |
| --- | --- | --- | --- |
| **OpenAI** | `OpenAI API Key (Whisper & GPT-4o)` | Whisper transcription + GPT-4o hook scoring, captions | **Yes** for the built-in engine |
| **Anthropic Claude** | `Anthropic Claude API Key (Optional)` | Alternate transcript/story analysis | Optional |
| **Deepgram** | `Deepgram API Key (Optional Fast ASR)` | Faster speech-to-text with word timestamps | Optional |
| **OpenShorts / ClipSDK** | Engine key | External clipping engine adapters (automated API not verified yet) | Optional |

The built-in engine is `CLIPVERSE Native Engine (FFmpeg + GPT-4o + Whisper)` and it only needs the
OpenAI key. Claude and Deepgram are fallbacks, not requirements.

---

## 2. Get the OpenAI key

1. Open <https://platform.openai.com/api-keys> and sign in.
2. **API keys → Create new secret key**, name it `CLIPVERSE-Worker`.
3. Copy it immediately (`sk-proj-…`). OpenAI shows it only once — if you lose it, create another.
4. Make sure the account has a credit balance: **Settings → Billing** (a `429 Insufficient Quota`
   error later means the balance is empty, not that the key is wrong).

Optional keys: [Anthropic](https://console.anthropic.com/settings/keys) (`sk-ant-…`),
[Deepgram](https://console.deepgram.com/) (`dg_…`).

---

## 3. Paste it into the app

You must be signed in as an **Admin** (the first account created on the project). Vault-backed keys
are admin-only by design; creator accounts see them as read-only.

1. Open **CLIPVERSE → Connections**.
2. Scroll to **AI & Transcription Providers** (the brain icon section).
3. Paste the key into **OpenAI API Key (Whisper & GPT-4o)**.
4. Tap **Save**, then **Test Connection**. The sparkle `AI Help` button on the field explains each provider inline.
5. The badge turns **Connected** and the field collapses to a masked preview
   (`sk-…abcd`). That is your confirmation the key works.

The same section holds the optional Claude and Deepgram keys. Engine keys for external adapters
(OpenShorts, ClipSDK) are in **Connections → Clipping Engines**.

### What happens to the key

- It is encrypted with AES-256-GCM by the `manage-secrets` Edge Function and stored in
  `service_credentials` on your central Supabase project.
- The plaintext is never returned to the app again, never logged, and never bundled into the APK.
- `ENCRYPTION_KEY` (Edge Function secret) decrypts it. Do not rotate or delete that secret or the
  saved keys become unreadable and must be re-entered.
- Only `service_role` (server side) can read the encrypted rows; RLS blocks clients.

---

## 4. When the worker picks it up

The worker resolves the key at job time:

```
service_credentials.openai_api_key (vault)  →  OPENAI_API_KEY (worker env)  →  job fails
```

- Vault value wins when both exist.
- No worker restart is needed after saving in the app — the next job decrypts the current value.
- If you host the worker yourself and never use the in-app vault, set `OPENAI_API_KEY` in its
  environment instead ([worker deploy](PHONE_SETUP.md#3-deploy-the-247-cloud-worker-servicesworker)).

You can verify the worker is alive in **Overview** (worker online indicator) or by calling
`GET /health` on the worker URL.

---

## 5. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `401 Invalid API Key` | Truncated copy, extra space, or revoked key | Re-copy the full key; create a new one if revoked |
| `429 Insufficient Quota` | Provider account has no credit | Add billing credit at the provider |
| Save fails with `manage-secrets` error | Edge Functions not deployed | Deploy them from **Actions → Deploy Supabase Edge Functions** |
| Field is read-only | Signed in as a creator, not the admin | Sign in with the admin account |
| Badge stays **Disconnected** after Test | Network blocked, or provider rejects the key | Check the inline error under the field |
| Jobs fail with "no API key" | Key missing in both the vault and worker env | Save the key in Connections, or set `OPENAI_API_KEY` on the worker |
| Previously working keys suddenly fail after a deploy | `ENCRYPTION_KEY` changed | Restore the original secret, or re-save the keys |

---

## 6. Security rules

- **Never** put an AI key in `VITE_*` variables, the APK, `README`, screenshots, or a commit.
- **Never** put the Supabase `service_role` key in the app — it bypasses RLS.
- **Never** share a key in chat. If one leaks, revoke it at the provider and create a new one.
- Rotate keys at the provider first, then paste the new value in Connections and Test again.

---

## 7. Related guides

- [Download & install on a phone](PHONE_SETUP.md)
- [Central auth, workspace database and the credential vault](CENTRAL_AUTH_SETUP.md)
- [Free-plan limits and costs](SUPABASE_FREE_PLAN_SETUP.md)
