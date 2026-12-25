/**
 * CLIPVERSE Setup Assistant — knowledge base + strict scope matching.
 *
 * The assistant is deliberately NOT a general-purpose chatbot. It answers from
 * this curated allowlist of CLIPVERSE topics, which covers the whole
 * application: every screen, the clipping pipeline, AI/engine/social keys, the
 * workspace database, publishing, analytics, admin actions and troubleshooting.
 * Anything outside that falls through to an explicit refusal. That is the only
 * reliable way to enforce "setup and app questions only", because a free-form
 * LLM can always be talked out of a prompt-level restriction.
 *
 * To teach it a new topic, add an entry here — no other code changes needed.
 */

import {
  SUPABASE_API_SETTINGS_URL,
  SUPABASE_NEW_PROJECT_URL,
  WORKSPACE_TEMPLATE_DEVELOP_RAW_URL,
  WORKSPACE_TEMPLATE_SQL,
  workspaceTemplateEditorUrl,
} from '../workspaceTemplate';

export interface KnowledgeAnswer {
  id: string;
  title: string;
  keywords: string[];
  summary: string;
  steps?: string[];
  code?: { label?: string; language: string; content: string };
  /** One-tap copy for a long value that must not be rendered in the chat. */
  copy?: { label: string; value: string; hint?: string };
  links?: { label: string; url: string }[];
}

export const OUT_OF_SCOPE_REPLY =
  "I can only help with CLIPVERSE itself — setup and every screen in the app: sources, clipping jobs, AI keys, social accounts, publishing, analytics, workspace database, admin, updates and troubleshooting. " +
  "I can't answer general questions, and I won't share or guess passwords or API keys. Try one of the suggestions below, or ask about a screen or feature.";

export const GREETING_REPLY =
  "Hi! I'm the CLIPVERSE Assistant. I know every screen in this app — clipping pipeline, AI keys, social publishing, analytics, settings and setup. What are you trying to do?";

export const KNOWLEDGE: KnowledgeAnswer[] = [
  {
    id: 'create-supabase-project',
    title: 'Create database from template',
    keywords: [
      'create supabase', 'supabase project', 'new project', 'set up supabase', 'setup supabase',
      'database setup', 'create database', 'make database', 'supabase database', 'backend setup',
      'where do i start', 'get started', 'initial setup', 'first setup', 'template',
      'create database from template', 'zero cli', 'no cli', 'prefilled sql',
    ],
    summary:
      'One Supabase project per account. The CLIPVERSE template already contains every table, column, trigger, RLS policy and seed row, so there are no migrations to run one by one — copy the template once, paste it in the SQL Editor and press Run.',
    steps: [
      'Open supabase.com, sign in with GitHub, and create a project (name it clipverse, pick the closest region, save the database password).',
      'Wait 1-2 minutes until the project is ready.',
      'Tap Copy template SQL below (or Connections → Workspace Database → Copy Template SQL).',
      'Tap Open SQL Editor, paste into a new query, then press Run. You should see "Success. No rows returned". Tables, triggers, RLS policies and seed rows are created in this single step.',
      'Go to Project Settings → API and copy the Project URL and the anon public key.',
      'In CLIPVERSE open Connections → Workspace Database, paste both values, then tap Save DB Credentials. The key is encrypted and linked to your account, so on another phone you only log in — no re-entering keys.',
    ],
    copy: { label: 'Copy template SQL', value: WORKSPACE_TEMPLATE_SQL },
    links: [
      { label: 'Open SQL Editor', url: workspaceTemplateEditorUrl() },
      { label: 'Create a project', url: SUPABASE_NEW_PROJECT_URL },
      { label: 'Template file', url: WORKSPACE_TEMPLATE_DEVELOP_RAW_URL },
      { label: 'Project API settings', url: SUPABASE_API_SETTINGS_URL },
    ],
  },
  {
    id: 'run-migrations',
    title: 'Run the SQL migrations (tables + security)',
    keywords: [
      'migration', 'migrations', 'sql', 'schema', 'run sql', 'sql editor', 'import database',
      'tables missing', 'relation does not exist', 'table does not exist', 'error 42p01',
      'initial schema',
    ],
    summary:
      'You no longer need these files: the one-file CLIPVERSE template already contains migrations 0001–0006. Use the migrations only if you want to apply changes by hand on an existing project.',
    steps: [
      'Preferred: ask "create database from template", copy the template SQL, paste it once in the SQL Editor and Run — that is the whole schema.',
      'Legacy/manual alternative: Supabase dashboard → SQL Editor → New query.',
      'Paste all of supabase/migrations/0001_initial_schema.sql and click Run. Expect "Success. No rows returned".',
      'New query again, paste supabase/migrations/0002_public_access_and_admin_controls.sql and Run.',
      'New query again, paste supabase/migrations/0003_free_plan_guardrails.sql and Run. It must run last: it extends a function created by 0002.',
      'Check Table Editor: you should see profiles, processing_jobs, clips, publishing_jobs, social_accounts, platform_settings and the rest.',
    ],
    code: {
      language: 'bash',
      label: 'Or from a terminal with the Supabase CLI',
      content:
        'supabase link --project-ref <your-project-ref>\nsupabase db push',
    },
  },
  {
    id: 'ai-provider-keys',
    title: 'Add AI provider keys for the clipping engine',
    keywords: [
      'api key', 'api keys', 'ai key', 'ai keys', 'ai provider', 'ai providers',
      'ai agent', 'ai agents', 'configure api key', 'add api key', 'paste api key',
      'openai key', 'openai api key', 'gpt key', 'gpt-4o key', 'whisper key',
      'transcription key', 'claude key', 'anthropic key', 'deepgram key',
      'clipping engine key', 'engine api key',
    ],
    summary:
      'AI keys never go in the APK or in GitHub: open Connections → AI & Transcription Providers, paste the key and tap Save. It is encrypted with AES-256-GCM and the worker decrypts it only when a clipping job runs.',
    steps: [
      'Create the key at the provider — platform.openai.com → API keys → Create new secret key. This one key powers Whisper transcription and GPT-4o hook scoring.',
      'In CLIPVERSE open Connections → AI & Transcription Providers.',
      'Paste it into "OpenAI API Key (Whisper & GPT-4o)" and tap Save, then Test Connection. Optionally add Anthropic Claude (alternate analysis) or Deepgram (faster transcription).',
      'Wait for the "Connected" badge with the masked preview — the full key is never displayed again, never logged and never bundled into the APK.',
      'Start a clipping job. The worker reads the decrypted key from the vault, or falls back to OPENAI_API_KEY on the worker host — no rebuild or restart needed.',
    ],
    code: {
      language: 'text',
      label: 'Which key goes where',
      content:
        'OpenAI (Whisper + GPT-4o)    -> Connections → AI & Transcription Providers → OpenAI API Key\n' +
        'Anthropic Claude (optional)  -> same section → Anthropic Claude API Key\n' +
        'Deepgram (optional fast ASR) -> same section → Deepgram API Key\n' +
        'OpenShorts / ClipSDK         -> Connections → Clipping Engines → engine key\n' +
        'Worker-host fallback         -> OPENAI_API_KEY environment variable (server only)',
    },
    links: [
      { label: 'OpenAI API keys', url: 'https://platform.openai.com/api-keys' },
      { label: 'Anthropic API keys', url: 'https://console.anthropic.com/settings/keys' },
      { label: 'Deepgram API keys', url: 'https://console.deepgram.com/' },
    ],
  },
  {
    id: 'get-api-credentials',
    title: 'Find the Supabase URL and anon key',
    keywords: [
      'anon key', 'project url', 'supabase url', 'credentials', 'supabase api key',
      'where is my supabase key', 'where is anon',
      'connect app', 'app cannot connect', 'cannot connect', 'not configured', 'setup screen',
      'vite_supabase', 'supabase key',
    ],
    summary:
      'The app needs exactly two values: the Project URL and the anon public key. Never put the service_role key in the app.',
    steps: [
      'Supabase dashboard → Project Settings → API.',
      'Copy "Project URL" (looks like https://abcdefgh.supabase.co).',
      'Copy the "anon" / "public" key (a long JWT).',
      'In the app: Setup screen → paste both → Save (it reloads).',
      'In GitHub: Settings → Secrets and variables → Actions → add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY so every APK build has them baked in.',
    ],
    code: {
      language: 'text',
      label: 'What goes where',
      content:
        'App / APK build      -> VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (anon key is public by design)\n' +
        'Cloud worker / Edge  -> SUPABASE_SERVICE_ROLE_KEY (server only, never in the app)',
    },
  },
  {
    id: 'app-tour',
    title: 'What every CLIPVERSE screen does',
    keywords: [
      'app tour', 'what can the app do', 'all screens', 'screen guide', 'navigation', 'menu',
      'how does the app work', 'app guide', 'features', 'sections', 'find a screen',
      'find publishing', 'find analytics', 'find settings', 'find clips', 'find jobs',
      'find sources', 'find notifications', 'find connections',
      'what does overview show', 'workflow', 'start to finish', 'clipping workflow',
    ],
    summary:
      'CLIPVERSE is one pipeline: pick a source → the worker transcribes and scores it → review clips → publish to your social accounts → watch analytics. Each screen is one step of that pipeline, plus settings for keys and automation.',
    steps: [
      'Overview — totals, worker-online status, a 7-day clips-vs-published chart and recent jobs.',
      'Discover — paste a public YouTube/Twitch URL or a direct video file, choose Gaming or General mode, and queue it.',
      'Sources — save channels/URLs with auto-discovery every N hours, so new videos queue themselves.',
      'Clipping Jobs — live queue: pending, processing (with %), completed, failed; retry or cancel per job.',
      'Clips Library — watch generated clips, see their 0–100 performance score, and queue one for publishing with a caption.',
      'Publishing — every publishing job by status (scheduled, publishing, published, failed) with per-platform counts.',
      'Social Accounts — connect YouTube Shorts, TikTok, Instagram Reels and Facebook Reels.',
      'Analytics — views and engagement synced back from the platforms, with a platform breakdown.',
      'AI Intelligence — real clip counts, hook-score averages, caption coverage and which AI providers are connected.',
      'Clipping Engines — primary/fallback engine, quotas and usage; keys live in Connections.',
      'Notifications — in-app alerts for clips, publishing, failures and daily summaries.',
      'Connections — Supabase workspace DB, AI provider keys, engine keys and social OAuth credentials.',
      'Settings — account and switch/sign out, notification toggles, auto-publish + quality threshold, app updates.',
      'Users & Usage (admins only) — invite people, promote/demote admins, revoke access, see per-creator output.',
    ],
    code: {
      language: 'text',
      label: 'Pipeline at a glance',
      content:
        'Discover / Sources  ->  Clipping Jobs  ->  Clips Library\n' +
        '                                   |\n' +
        '                                   v\n' +
        '                        Publishing  ->  Analytics\n\n' +
        'Connections (keys) + Settings (automation) feed every step.',
    },
  },
  {
    id: 'connect-youtube',
    title: 'Connect YouTube Shorts for publishing',
    keywords: [
      'youtube', 'youtube shorts', 'upload shorts', 'youtube oauth', 'connect youtube',
      'youtube upload', 'google oauth consent', 'youtube data api', 'youtube not publishing',
    ],
    summary:
      'YouTube publishing needs your own Google OAuth app: one Client ID + Secret in Connections, then the Google consent screen once per channel. Until Google verifies the app, uploads are limited to test users.',
    steps: [
      'In console.cloud.google.com create (or pick) a project and enable "YouTube Data API v3".',
      'Configure the OAuth consent screen and add scopes youtube.upload and youtube.readonly.',
      'Create an OAuth 2.0 Client (Web application) with redirect URI https://<project-ref>.supabase.co/functions/v1/oauth-callback.',
      'In CLIPVERSE → Connections → Social Media Publishing APIs, save YouTube OAuth Client ID and Client Secret, then Test Connection.',
      'Open Social Accounts → YouTube Shorts → Connect and approve the Google consent screen for the channel.',
      'Publishing uses a 9:16 clip, so keep the clip vertical; the account appears in the Clips Library publish modal.',
    ],
    links: [
      { label: 'Google Cloud credentials', url: 'https://console.cloud.google.com/apis/credentials' },
      { label: 'YouTube upload API docs', url: 'https://developers.google.com/youtube/v3/guides/uploading_a_video' },
    ],
  },
  {
    id: 'connect-tiktok',
    title: 'Connect TikTok for publishing',
    keywords: [
      'tiktok', 'connect tiktok', 'tiktok oauth', 'content posting api', 'tiktok client key',
      'tiktok video publish', 'tiktok draft', 'tiktok app review',
    ],
    summary:
      'TikTok needs a developer app with Login Kit and the Content Posting API. Until TikTok approves the app, automated posts stay private or become drafts — that is a TikTok restriction, not an app bug.',
    steps: [
      'Create an app at developers.tiktok.com and add the Login Kit and Content Posting API products.',
      'Request scopes video.upload, video.publish and user.info.basic, then submit the app for TikTok review.',
      'Save the Client Key and Client Secret in Connections → Social Media Publishing APIs.',
      'Add the redirect URI https://<project-ref>.supabase.co/functions/v1/oauth-callback in the TikTok app settings.',
      'Open Social Accounts → TikTok → Connect and approve access.',
      'Sandbox mode only produces private/draft posts; production posting works after TikTok review passes.',
    ],
    links: [
      { label: 'TikTok developer portal', url: 'https://developers.tiktok.com' },
      { label: 'Content Posting API', url: 'https://developers.tiktok.com/doc/content-posting-api-get-started' },
    ],
  },
  {
    id: 'connect-instagram-facebook',
    title: 'Connect Instagram Reels or Facebook Reels',
    keywords: [
      'instagram', 'instagram reels', 'facebook', 'facebook reels', 'meta app', 'meta graph api',
      'instagram professional', 'connect instagram', 'connect facebook', 'pages_manage_posts',
      'instagram_content_publish',
    ],
    summary:
      'Both Reels targets use one Meta Business app. Instagram must be a Professional (Creator/Business) account linked to a Facebook Page — personal Instagram accounts cannot publish through the API.',
    steps: [
      'Create a Business app at developers.facebook.com and add Instagram Graph API plus Facebook Login for Business.',
      'Request permissions instagram_basic, instagram_content_publish, pages_show_list and pages_manage_posts, then complete App Review.',
      'Save the Meta App ID and App Secret in Connections → Social Media Publishing APIs.',
      'Add redirect URI https://<project-ref>.supabase.co/functions/v1/oauth-callback to the Meta app.',
      'Open Social Accounts → Instagram Reels or Facebook Reels → Connect and pick the Page/Professional account.',
      'Personal accounts and unlinked Pages are the two most common reasons this connection fails.',
    ],
    links: [
      { label: 'Meta for developers', url: 'https://developers.facebook.com' },
      { label: 'Instagram content publishing', url: 'https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media' },
    ],
  },
  {
    id: 'publishing-errors',
    title: 'A clip failed to publish',
    keywords: [
      'publish failed', 'publishing failed', 'failed to publish', 'upload failed', 'token expired',
      'reconnect account', 'publishing stuck', 'scheduled not published', 'publish retry',
      'publishing error', 'clip not on tiktok', 'clip not on youtube',
    ],
    summary:
      'Publishing failures are almost always the social credential, not the clip: an expired token, a missing app review, or a media file that already expired on the free plan.',
    steps: [
      'Open Publishing, pick the failed filter and read the error text on the job.',
      'If it says token/invalid credentials, open Social Accounts and reconnect that platform.',
      'If it says permission/scope, the developer app review is still pending for that permission.',
      'If the clip shows "Media expired — kept for analytics", storage retention removed the file: re-run the job to get a fresh clip.',
      'Tap Retry on the publishing job after fixing the cause — no need to re-clip.',
      'Still failing? Confirm the platform account still exists, is a professional/business account where required and has posting rights.',
    ],
  },
  {
    id: 'clips-and-captions',
    title: 'Review clips, captions and scores',
    keywords: [
      'clips library', 'download clip', 'edit caption', 'captions', 'subtitle', 'clip score',
      'performance score', '9:16', 'reframe', 'vertical video', 'clip quality', 'captions wrong',
      'publish clip', 'my clips', 'where are my clips', 'clips empty', 'review clips',
    ],
    summary:
      'The Clips Library holds the finished 9:16 clips: watch them, check the 0–100 score, then queue one for publishing with its caption and hashtags. Captions are generated automatically during processing.',
    steps: [
      'Open Clips Library — each card shows duration, score and status.',
      'Tap a clip to preview it; captions are burned in (karaoke style) during processing, so a wrong caption means re-running the job.',
      'Tap Publish to choose a connected account, then edit the caption and hashtags before Queue Publish Job.',
      'No connected accounts in the dropdown? Connect one in Social Accounts first.',
      'The score is post-publish: it fills in only after the platform metrics sync, so a new clip can show no score yet.',
      'Clips without storage_url are past the plan retention window; they keep analytics but cannot be published again.',
    ],
  },
  {
    id: 'enable-google',
    title: 'Enable Google sign-in',
    keywords: [
      'google', 'google sign-in', 'google login', 'sign in with google',
      'continue with google', 'google oauth', 'google provider', 'unsupported provider',
      'provider is not enabled', 'google not working',
    ],
    summary:
      'Google must be enabled in Supabase before the "Continue with Google" button works. Google also requires the OAuth callback URL to be in your redirect allow-list.',
    steps: [
      'Google Cloud Console → APIs & Services → OAuth consent screen → set to External.',
      'Credentials → Create credentials → OAuth client ID → Web application.',
      'Authorized redirect URI: https://<your-project-ref>.supabase.co/auth/v1/callback',
      'Supabase dashboard → Authentication → Providers → Google: paste Client ID and secret, enable, save.',
      'Supabase dashboard → Authentication → URL Configuration → add redirect URLs:',
      '  • clipverse://auth-callback (Android APK)',
      '  • http://localhost:3000 (local web development)',
      '  • https://<your-production-domain> (production)',
    ],
    links: [{ label: 'Supabase providers', url: 'https://supabase.com/dashboard/project/_/auth/providers' }],
  },
  {
    id: 'enable-github',
    title: 'Enable GitHub sign-in',
    keywords: [
      'github', 'github sign-in', 'github login', 'sign in with github',
      'continue with github', 'github oauth', 'github provider',
    ],
    summary:
      'GitHub must be enabled in Supabase before the "Continue with GitHub" button works. GitHub also requires the OAuth callback URL in your redirect allow-list.',
    steps: [
      'GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.',
      'Authorization callback URL: https://<your-project-ref>.supabase.co/auth/v1/callback',
      'Supabase dashboard → Authentication → Providers → GitHub: paste Client ID and secret, enable, save.',
      'Supabase dashboard → Authentication → URL Configuration → add redirect URLs:',
      '  • clipverse://auth-callback (Android APK)',
      '  • http://localhost:3000 (local web development)',
      '  • https://<your-production-domain> (production)',
    ],
    links: [{ label: 'Supabase providers', url: 'https://supabase.com/dashboard/project/_/auth/providers' }],
  },
  {
    id: 'enable-anonymous',
    title: 'Enable guest (anonymous) sign-in',
    keywords: [
      'guest', 'guest sign-in', 'anonymous', 'continue as guest', 'anonymous sign-in',
      'guest disabled', 'anonymous sign-ins are disabled', 'guest sign-in is disabled',
    ],
    summary:
      'Guest accounts are anonymous Supabase users stored on the current device/session. They can be bound to Google or GitHub from Settings → Account so the workspace is recoverable; otherwise signing out loses it. Anonymous sign-ins and Manual Linking must be enabled in every customer-owned Supabase project.',
    steps: [
      'Supabase dashboard → Authentication → Sign In / Providers.',
      'Enable "Anonymous sign-ins" and Save.',
      'Supabase dashboard → Authentication → Providers → Manual Linking: enable it so guests can bind Google/GitHub.',
      'No email or password is involved — a guest is a real account scoped by Row Level Security.',
      'In the app: Settings → Account → Bind this guest account → Continue with Google / GitHub. The same account id and data are kept.',
      'Warning: signing out before binding is irreversible.',
    ],
  },
  {
    id: 'redirect-urls',
    title: 'Configure redirect URLs for OAuth',
    keywords: [
      'redirect url', 'redirect urls', 'callback url', 'oauth callback', 'url configuration',
      'clipverse://auth-callback', 'localhost:3000', 'redirect not allowed', 'invalid redirect uri',
    ],
    summary:
      'The app uses clipverse://auth-callback as its custom scheme on Android. It must be listed in Supabase → Authentication → URL Configuration along with your web origins.',
    steps: [
      'Supabase dashboard → Authentication → URL Configuration → Redirect URLs.',
      'Add every URL the app can run on:',
      '  • clipverse://auth-callback — Android APK deep link',
      '  • http://localhost:3000 — local web development',
      '  • https://<your-production-domain> — hosted web build',
      'Google refuses OAuth inside embedded WebViews, so Android always opens the system browser and returns through this deep link.',
    ],
  },
  {
    id: 'email-rate-limit',
    title: 'Authentication email daily limit',
    keywords: [
      'email limit', 'daily limit', 'rate limit', 'authentication email', 'password reset limit',
      'confirmation email limit', 'too many emails', 'email limit reached',
    ],
    summary:
      'CLIPVERSE limits authentication emails to 10 requests per recipient per rolling 24-hour period. This covers password reset, email confirmation, and resend confirmation. The limit uses a SHA-256 hash of the email — the raw address is never stored.',
    steps: [
      'If you hit the limit: "You have reached the daily authentication email limit. Try again tomorrow."',
      'The limit resets after the rolling 24-hour window expires.',
      'Important: Supabase’s built-in confirmation email is sent internally, so this guard protects CLIPVERSE-initiated requests only. A strict provider-wide limit would require replacing Supabase’s built-in email delivery with custom SMTP — not done unless explicitly requested.',
    ],
  },
  {
    id: 'public-signup',
    title: 'Enable public signup',
    keywords: [
      'public signup', 'signup', 'sign up', 'open registration', 'allow new users',
      'new user cannot register', 'cannot create account', 'registration disabled',
      'invite only', 'publicly available', 'let people join',
    ],
    summary:
      'Public signup is a Supabase Auth setting. Once enabled, anyone can create a Creator account — Admin rights are still granted only by the server.',
    steps: [
      'Supabase dashboard → Authentication → Providers → Email.',
      'Turn ON "Allow new users to sign up" and Save.',
      'Apps built after this change show a "Create account" tab on the login screen.',
      'Every new account is created with role = creator. The very first account in a fresh project becomes Admin exactly once.',
    ],
    links: [{ label: 'Authentication settings', url: 'https://supabase.com/dashboard/project/_/auth/providers' }],
  },
  {
    id: 'first-admin',
    title: 'Who is the admin, and how do I add another one?',
    keywords: [
      'admin', 'admin id', 'admin account', 'first admin', 'become admin',
      'no admin', 'admin missing', 'who is admin', 'admin login', 'admin password',
      'promote user', 'make user admin', 'add admin', 'second admin', 'another admin',
    ],
    summary:
      'The first account created in a fresh project becomes admin automatically, once. After that, any admin can promote another account — so you can watch every creator’s stats from a second phone.',
    steps: [
      'Create the account first (app signup or Supabase → Authentication → Users → Add user).',
      'Check Table Editor → profiles: the first row must have role = admin.',
      'A one-shot marker in platform_settings (bootstrap_admin) prevents a second automatic promotion — even if all profiles are deleted later.',
      'To promote somebody: sign in as an admin → Users & Usage → shield icon on that user → Make admin.',
      'They then sign in on their own phone and see the same Users & Usage page with every creator’s stats. The shield icon also demotes them again.',
    ],
    code: {
      language: 'sql',
      label: 'Or promote directly in the SQL Editor',
      content:
        "UPDATE public.profiles\nSET role = 'admin'\nWHERE email = 'you@example.com';",
    },
  },
  {
    id: 'revoke-access',
    title: 'Suspend or restore a user',
    keywords: [
      'revoke', 'suspend', 'ban', 'block user', 'remove access', 'disable account',
      'deactivate user', 'kick user', 'restore access', 'reactivate', 'delete user',
      'user management',
    ],
    summary:
      'Admin → User Management. Suspending flips profiles.is_active to false, which instantly blocks every row and file through Row Level Security.',
    steps: [
      'Open User Management (Admin only).',
      'Press the ban button on a user and confirm.',
      'Their app shows "Access revoked" and their session is invalidated as soon as the auth ban applies.',
      'For a hard ban that also invalidates existing tokens, deploy supabase/functions/admin-user-actions.',
      'Press the restore button to reactivate — no data is deleted.',
    ],
    code: {
      language: 'bash',
      label: 'Deploy the account-action function',
      content: 'supabase functions deploy admin-user-actions',
    },
  },
  {
    id: 'user-usage-stats',
    title: 'See how many clips users made, and on which platforms',
    keywords: [
      'usage', 'how many clips', 'clip count', 'stats', 'statistics', 'analytics per user',
      'which platform', 'platform usage', 'who clipped', 'user activity', 'report',
    ],
    summary:
      'User Management shows per-user totals and a platform breakdown (YouTube Shorts / TikTok / IG Reels / FB Reels) computed by the admin_user_usage() SQL function.',
    steps: [
      'Sign in as Admin → User Management.',
      'Each card shows clips generated, published count, and per-platform numbers.',
      'Only aggregate counts are returned — connected account handles and tokens are never exposed to this view.',
    ],
  },
  {
    id: 'deploy-edge-functions',
    title: 'Deploy Edge Functions',
    keywords: [
      'edge function', 'functions deploy', 'invite-user', 'manage-secrets', 'oauth-connect',
      'function not found', 'failed to send a request', 'functions invoke', 'deploy function',
      'admin-user-actions',
    ],
    summary:
      'Edge Functions handle invites, encrypted API keys and OAuth. They must be deployed separately from the database.',
    steps: [
      'Install the CLI and log in: npm i -g supabase, then supabase login.',
      'Link the project: supabase link --project-ref <ref>.',
      'Deploy: supabase functions deploy invite-user manage-secrets oauth-connect admin-user-actions.',
      'Set the secrets listed below (Dashboard → Edge Functions → Secrets).',
    ],
    code: {
      language: 'bash',
      label: 'Required secrets',
      content:
        'supabase secrets set ENCRYPTION_KEY=<32+ random characters>\n' +
        '# SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically',
    },
  },
  {
    id: 'encryption-key',
    title: 'Generate the ENCRYPTION_KEY',
    keywords: [
      'encryption key', 'encryption_key', 'encrypt', 'secret key', 'vault', 'aes',
      'generate key', 'random string',
    ],
    summary:
      'ENCRYPTION_KEY encrypts saved provider API keys (AES-256-GCM) inside the service_credentials table. If it changes, previously saved keys can no longer be decrypted.',
    steps: [
      'Generate a long random value.',
      'Store it as an Edge Function secret — never in the app or the repo.',
    ],
    code: {
      language: 'bash',
      label: 'Generate 48 random characters',
      content:
        "openssl rand -base64 48\nsupabase secrets set ENCRYPTION_KEY=\"$(openssl rand -base64 48)\"",
    },
  },
  {
    id: 'release-apk-signing',
    title: 'Signed release APK (keystore secrets)',
    keywords: [
      'signed apk', 'release build', 'keystore', 'keytool', 'signing', 'ANDROID_KEYSTORE_BASE64',
      'store password', 'key alias', 'upload key', 'play store',
    ],
    summary:
      'The release workflow refuses to run until four signing secrets exist, because shipping an unsigned release build is not safe.',
    steps: [
      'Create a keystore with the command below and keep the file private.',
      'Base64-encode it and add all four GitHub secrets.',
      'Run the "Build Android Release APK" workflow with a tag such as v0.1.0.',
    ],
    code: {
      language: 'bash',
      label: 'Create + encode a keystore',
      content:
        "keytool -genkeypair -v -keystore release.keystore -alias clipverse -keyalg RSA -keysize 2048 -validity 10000\n" +
        'base64 -w0 release.keystore   # paste into ANDROID_KEYSTORE_BASE64',
    },
  },
  {
    id: 'sources-discovery',
    title: 'Add a video source and auto-discover videos',
    keywords: [
      'add source', 'video source', 'auto discover', 'auto-discovery', 'discovery frequency',
      'twitch channel', 'youtube channel', 'direct url', 'gaming mode', 'game title',
      'queue video', 'discover videos', 'paste video url', 'source not finding videos',
    ],
    summary:
      'Sources watch a channel or URL and queue new uploads automatically; Discover is the one-off version of the same thing. Both end up as processing jobs for the worker.',
    steps: [
      'One-off: open Discover, paste a public YouTube/Twitch URL or a direct video file, choose Gaming or General mode, then tap the queue button.',
      'Gaming mode prioritises clutch plays, eliminations, wins, fails and reactions; add the game title for better scoring.',
      'Recurring: open Sources → Add Source, give it a name and URL, pick the type (YouTube Channel, Twitch Channel, Direct URL) and a category.',
      'Turn on Auto-discover and set how often it checks (default every N hours); new videos queue themselves.',
      'The worker must be running for queued jobs to process — check worker-online status on Overview.',
      'Only process videos you have the rights to clip; DRM and private content are not bypassed.',
    ],
  },
  {
    id: 'processing-stuck',
    title: 'Jobs stay pending or the worker is offline',
    keywords: [
      'job pending', 'stuck in pending', 'stuck at 0', 'jobs not processing', 'worker offline',
      'no clips generated', 'queue stuck', 'job cancelled', 'worker not running', 'processing forever',
    ],
    summary:
      'The app only queues work; the cloud worker does the FFmpeg/AI step. Pending jobs mean no worker is consuming the queue — that is a deployment issue, not an app bug.',
    steps: [
      'Open Overview and check the worker status card, or call GET /health on your worker URL.',
      'If the worker is offline, start it (Railway/Fly.io/VPS) and confirm it connects with SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.',
      'Check the worker logs for FFmpeg, Whisper or OpenAI errors; a missing AI key stops the job at the analysis step.',
      'On Clipping Jobs, failed jobs keep error_message — fix the cause, then tap Retry (it resets to pending).',
      'One job at a time per worker instance is normal on the free tier; multiple queued jobs just wait.',
      'Cancelled jobs stay as history only; queue the source again to retry.',
    ],
  },
  {
    id: 'analytics-scores',
    title: 'Analytics and clip performance scores',
    keywords: [
      'analytics', 'views', 'engagement', 'performance data', 'metrics', 'platform breakdown',
      'performance score', 'view count wrong', 'no analytics', 'stats empty', 'engagement rate',
    ],
    summary:
      'Analytics is read-only data synced back from the platforms. Nothing shows until a clip is actually published and the worker refreshes the snapshots.',
    steps: [
      'Publish at least one clip — Analytics only reads published jobs.',
      'Open Analytics for weekly views/engagement and the per-platform breakdown.',
      'The 0–100 performance score appears on the clip once a metrics snapshot exists; it combines views, likes, comments, shares and watch time.',
      'Platform APIs update with delay (often hours), so a just-published clip can sit at zero.',
      'Empty after a day? Check the social account is still connected and the worker is running (snapshots are worker jobs).',
    ],
  },
  {
    id: 'account-and-sessions',
    title: 'Switch account, sign out, or recover a guest account',
    keywords: [
      'switch account', 'sign out', 'guest account', 'recover guest', 'guest lost',
      'bind guest', 'link guest', 'link my guest account', 'upgrade guest',
      'guest to google', 'guest to github', 'link google', 'link github',
      'change display name', 'change email', 'profile name', 'account settings', 'sign-in method',
      'different account',
    ],
    summary:
      'Settings → Account shows the signed-in identity and credentials state, with Switch account and Sign out. A guest can bind Google or GitHub from Settings → Account to keep the same workspace on other devices.',
    steps: [
      'Guest: open Settings → Account → "Bind this guest account" and choose Continue with Google or Continue with GitHub. The same account, clips and workspace are kept.',
      'Binding requires Manual Linking to be enabled in the Supabase project under Authentication → Providers → Manual Linking.',
      'Open Settings → Account → Switch account to sign in as somebody else (it clears the session first).',
      'Sign out keeps the account intact for Google/GitHub/email users; a guest session cannot be recovered after sign-out unless it was bound first.',
      'Display name comes from the provider/profile; email changes are done in the auth provider, then sign in again.',
      'Admins can revoke access from Users & Usage; the affected device shows an "Access revoked" screen on next launch.',
    ],
  },
  {
    id: 'notifications',
    title: 'Notifications and alert settings',
    keywords: [
      'notifications', 'alerts', 'push notifications', 'unread', 'mark all read', 'daily summary',
      'notification settings', 'no notifications', 'viral alerts', 'failure alerts',
    ],
    summary:
      'The Notifications screen shows in-app alerts; Settings → Notifications decides which events create them. Android push is off unless the build includes Firebase config.',
    steps: [
      'Open Notifications to read alerts; unread count is in the header and the nav badge.',
      'Open Settings → Notifications and toggle Clip Generated, Clip Published, Viral Alerts, Failure Alerts and Daily Summary.',
      'Push Notifications is a separate toggle: the current APK ships without google-services.json, so push is disabled until Firebase is configured (in-app alerts still work).',
      'Alerts are written by the worker/Edge Functions, so a stopped worker means no new failure alerts.',
      'Use Mark all as read on the Notifications screen to clear the badge.',
    ],
  },
  {
    id: 'workspace-data-plane',
    title: 'Central account vs your own workspace database',
    keywords: [
      'workspace database', 'own database', 'my supabase', 'data plane', 'experimental toggle',
      'two databases', 'workspace connected', 'per-user database', 'workspace not connected',
      'connect my database', 'data stays',
    ],
    summary:
      'You always sign in to CLIPVERSE central auth. Optionally you link your own Supabase project as a workspace; an experimental toggle routes sources, jobs and clips there while publishing, analytics, engines and admin stay central.',
    steps: [
      'Open Connections → Workspace Database and paste your project URL + anon key (Save DB Credentials).',
      'Run the one-file CLIPVERSE template in that project first — the app needs the tables to exist.',
      'The app signs into an account inside your project and restores that session silently on your other devices.',
      'The data-plane toggle (experimental) sends sources, clipping_jobs and clips to your project; everything else stays on the central project.',
      'The worker/publishing pipeline is not fully workspace-aware yet, so keep the toggle off unless you accept that limitation.',
      'Not connected is fine: the app falls back to the central project compiled into the build.',
    ],
  },
  {
    id: 'app-updates',
    title: 'Update the Android app',
    keywords: [
      'update app', 'new version', 'check for updates', 'apk update', 'latest version',
      'release notes', 'install update', 'update banner', 'app updates', 'version number',
    ],
    summary:
      'The app checks the GitHub debug-latest release after launch and every 6 hours, and Settings → App updates checks on demand. Installing an APK over the old one keeps you signed in.',
    steps: [
      'Open Settings → App updates → Check now; the panel shows installed version, commit and the latest release.',
      'When a newer build exists, a dismissible banner appears — tap it to open the APK download.',
      'Download the .apk file itself (not a workflow ZIP) and install it; versionCode always increases, so it installs over the old app.',
      'Same signing key across builds means no uninstall and no sign-out.',
      '"App not installed" means a different signing key or a lower versionCode — uninstall once, then install.',
    ],
  },
  {
    id: 'admin-roles',
    title: 'Promote admins, invite users and revoke access',
    keywords: [
      'promote to admin', 'promote someone', 'promote', 'make admin', 'make someone admin',
      'demote', 'invite user', 'users and usage', 'user list',
      'suspend user', 'revoke user', 'creator role', 'manage users', 'roles', 'admin panel',
    ],
    summary:
      'The first account is the admin. Admins manage everyone from Users & Usage: invite by email, promote/demote, revoke access and read per-creator usage. The last admin cannot be demoted.',
    steps: [
      'Open Users & Usage (visible only to admins) to see every account, role and usage.',
      'Tap Invite user, enter an email and pick Creator or Admin, then send — this calls the invite-user Edge Function.',
      'Public signup is on, so people can also register themselves and will appear in the list as creators.',
      'Promote or demote from the user row; the app refuses to demote the last remaining admin.',
      'Revoke access blocks the account: it sees an "Access revoked" screen and cannot use the workspace until restored.',
      'Per-user keys are admin-only, so creators cannot change vault credentials — they can still connect their own social accounts from their device.',
    ],
  },
  {
    id: 'security-privacy',
    title: 'Where keys and data are stored (security)',
    keywords: [
      'where are keys stored', 'is it safe', 'privacy', 'data stored', 'who can see my data',
      'audit log', 'encrypted', 'aes', 'service role', 'secure', 'key storage', 'rls policy',
    ],
    summary:
      'Provider keys are encrypted with AES-256-GCM in service_credentials and readable only by the service role; clients are blocked by RLS. The public anon key is safe in the app, the service_role key never is.',
    steps: [
      'AI/engine/OAuth secrets are saved through manage-secrets, encrypted and stored in service_credentials (admin-only writes, audit-logged).',
      'ENCRYPTION_KEY lives only in Edge Function secrets; changing it makes existing saved keys unreadable.',
      'Each user’s rows are protected by RLS; admin views use privileged server functions, not the client.',
      'The anon key in the APK is public by design; the service_role key must never reach the app, GitHub or chat.',
      'Guest data lives on the device only; workspace data lives in your own Supabase project when linked.',
      'Revoke a leaked provider key at the provider, then re-save the new one in Connections — keys are never displayed again after saving.',
    ],
  },
  {
    id: 'ai-intelligence',
    title: 'How hooks are scored and auto-publish works',
    keywords: [
      'ai intelligence', 'recommendations', 'hook score', 'quality threshold', 'auto publish',
      'auto-publish', 'model configuration', 'gpt-4o', 'whisper', 'viral score', 'clip selection',
      'why this clip', 'clip not good',
    ],
    summary:
      'Whisper transcribes, GPT-4o scores every candidate moment for hook strength and the worker keeps the best ones. AI Intelligence reports what the pipeline knows about your clips; Settings controls auto-publish and the minimum score.',
    steps: [
      'Make sure OpenAI is connected (Connections → AI & Transcription Providers) — without it nothing can be transcribed or scored.',
      'In Settings → Automation set Auto-Publish and the Quality Threshold (5.0–10.0); clips above the threshold publish without review.',
      'Gaming mode changes the scoring prompt to clutch plays, eliminations, wins, fails and reactions.',
      'AI Intelligence shows clip counts, average hook score, caption coverage, insight readiness and provider key status; recommendation cards unlock after 10+ clips have performance data.',
      'Weak clips usually mean low audio quality, no clear speech, or a source with no high-energy moments — try a different timestamp range.',
      'Higher threshold = fewer, safer clips; lower threshold = more volume to review manually.',
    ],
  },
  {
    id: 'worker-deploy',
    title: 'Deploy the 24/7 cloud worker',
    keywords: [
      'worker', 'docker', 'deploy worker', 'railway', 'fly.io', 'vps', '24/7', 'server',
      'processing', 'ffmpeg', 'worker env', 'openai_api_key', 'health port',
    ],
    summary:
      'The worker is the only component that needs FFmpeg, OpenAI and the service-role key. It must run on a server, never on the phone.',
    steps: [
      'Build the image from services/worker/Dockerfile.',
      'Set the environment variables listed below on your host (Railway, Fly.io, or a VPS).',
      'Start one instance, then confirm GET /health returns ok.',
      'Set GROQ/OpenAI keys in the app Connections screen instead if you prefer the encrypted vault.',
    ],
    code: {
      language: 'bash',
      label: 'Required worker environment',
      content:
        'SUPABASE_URL=...\nSUPABASE_SERVICE_ROLE_KEY=...\nOPENAI_API_KEY=...\nWORKER_ID=worker-1\nHEALTH_PORT=8080',
    },
  },
  {
    id: 'connect-platforms',
    title: 'Connect YouTube, TikTok, Instagram or Facebook',
    keywords: [
      'social account', 'connect account', 'connect platform', 'oauth app', 'publish platform',
      'platform review', 'developer app', 'api access', 'social api',
    ],
    summary:
      'Publishing uses official OAuth apps, so each platform must approve your developer app before real uploads work.',
    steps: [
      'Create a developer app per platform (Google Cloud Console for YouTube; TikTok for Developers; Meta for Developers).',
      'Request the upload scopes (YouTube: youtube.upload; TikTok: video.publish; Meta: pages + instagram_content_publish).',
      'Add the client id/secret in the app Connections screen, then connect the account.',
      'Store the returned tokens in social_accounts — they are encrypted by the worker/Edge Functions.',
    ],
  },
  {
    id: 'password-reset',
    title: 'Forgot password / cannot sign in',
    keywords: [
      'password', 'forgot password', 'reset password', 'wrong password', 'invalid credentials',
      'cannot login', 'cannot sign in', 'login failed', 'account locked', 'email not confirmed',
      'confirm email',
    ],
    summary:
      'Passwords are hashed by Supabase and can never be read back — not by the app, not by the Admin, not by this assistant. They can only be reset.',
    steps: [
      'Supabase dashboard → Authentication → Users → find the user → "Reset password" (or "Send magic link").',
      'If new accounts cannot sign in yet, check Authentication → Providers → Email: "Confirm email" must either be off or SMTP must be configured.',
      'If the account shows as suspended, an Admin must restore it in User Management.',
    ],
  },
  {
    id: 'free-plan-limits',
    title: 'Does CLIPVERSE work on the Supabase Free plan?',
    keywords: [
      'free plan', 'free tier', 'free supabase', 'no money', 'cost', 'pricing', 'paid plan',
      'billing', 'credit card', 'quota', 'limits', '500 mb', '1 gb storage', 'upgrade',
      'keep project awake', 'project paused', 'paused project',
    ],
    summary:
      'Yes. Everything in CLIPVERSE fits the Free plan: 500 MB database, 1 GB file storage, 50 MB per file, 500,000 Edge Function calls and 2M realtime messages a month. No paid add-on is used.',
    steps: [
      'Free projects pause after 7 days without activity. Run the "Supabase keep-alive" GitHub Action daily to prevent it.',
      'The Free plan has no automatic backups. Run the "Supabase backup" workflow weekly to keep a pg_dump artifact on GitHub.',
      'Storage is the limit that runs out first: the worker deletes media older than clip_retention_days (7 by default) and keeps the clip row for analytics.',
      'Uploads are rejected by a database trigger before the 1 GB bucket fills, so the project never gets restricted.',
      'Do not enable Point-in-Time Recovery, read replicas, custom domains, log drains, branching or image transformations — those are paid and the app does not need them.',
    ],
    code: {
      language: 'sql',
      label: 'Current free-plan settings',
      content:
        "SELECT key, value FROM public.platform_settings\nWHERE key IN ('storage_budget_mb','per_user_storage_mb','clip_retention_days');",
    },
  },
  {
    id: 'storage-full',
    title: 'Fix "storage is full" / upload rejected',
    keywords: [
      'storage full', 'quota exceeded', 'upload rejected', 'out of space', 'clip storage',
      'delete old clips', 'storage usage', 'media expired', 'storage trigger',
    ],
    summary:
      'Two independent caps protect the Free 1 GB bucket: per user (250 MB by default) and global (950 MB). Hitting either rejects the upload before Supabase restricts the project.',
    steps: [
      'Admin → Users & Usage shows the clip storage meter and per-user usage.',
      'Delete clips you no longer need, or lower clip_retention_days so the worker sweeps sooner.',
      'Raise per_user_storage_mb only if the global meter has room; never raise storage_budget_mb above 1000.',
      '"Media expired — kept for analytics" means retention removed the video but kept the row; that is expected.',
    ],
    code: {
      language: 'sql',
      label: 'Free space immediately',
      content:
        "UPDATE public.platform_settings SET value = '2'::jsonb WHERE key = 'clip_retention_days';\n" +
        "SELECT used_bytes, budget_bytes, object_count FROM public.admin_storage_usage();",
    },
  },
  {
    id: 'email-confirmation',
    title: 'Users cannot confirm their email after signup',
    keywords: [
      'confirm email', 'email confirmation', 'confirmation link', 'no email', 'smtp',
      'verification email', 'email not received', 'signup email', 'resend', 'brevo',
    ],
    summary:
      "Supabase's built-in mail sender is rate limited to a couple of messages per hour and is meant for testing. With Confirm email on, real users often never get the link.",
    steps: [
      'Fastest free fix: Authentication → Providers → Email → turn "Confirm email" off. Accounts work immediately.',
      'Production fix: Project Settings → Authentication → SMTP Settings, enable custom SMTP with a free provider (Resend, Brevo, Mailgun), then keep confirmation on.',
      'Also confirm "Allow new users to sign up" is enabled, otherwise Create account fails with a signups-disabled error.',
      'After changing either setting, existing unconfirmed accounts can sign in again once confirmed or once confirmation is disabled.',
    ],
  },
  {
    id: 'rls-errors',
    title: 'Fix "row-level security" / permission errors',
    keywords: [
      'row level security', 'rls', 'permission denied', '42501', 'not authorized', 'policy',
      'forbidden', 'no rows returned', 'unauthorized', 'jwt', 'invalid jwt', '401',
    ],
    summary:
      'Almost every "permission denied" in CLIPVERSE means one of: missing migration 0002, a suspended account, or a row owned by a different user.',
    steps: [
      'Confirm both migrations ran (0001 then 0002).',
      'Check profiles.is_active for the signed-in user — suspended accounts are blocked by RLS everywhere.',
      'Confirm you are not using the anon key where a user session is required.',
      'Invalid JWT usually means the project URL/key pair is from different projects — re-copy both.',
    ],
    code: {
      language: 'sql',
      label: 'Check the current user',
      content: "SELECT id, email, role, is_active FROM public.profiles WHERE id = auth.uid();",
    },
  },
  {
    id: 'apk-build-failures',
    title: 'APK build failed — common causes',
    keywords: [
      'build failed', 'workflow failed', 'ci failed', 'lockfile', 'pnpm', 'setup-android',
      'sdkmanager', 'gradle failed', 'java version', 'jvm', 'compilation error', 'yaml',
      'no jobs', 'android sdk',
    ],
    summary:
      'The pipeline has a known set of failure modes; each has a specific fix rather than a retry.',
    steps: [
      '"Dependencies lock file is not found" → pnpm-lock.yaml is missing; commit it and use --frozen-lockfile.',
      '"ERR_PNPM_IGNORED_BUILDS" → approve the build script in pnpm-workspace.yaml (allowBuilds).',
      'Workflow fails in 0s with no jobs → the YAML is invalid; run actionlint before pushing.',
      '"Failed to find package \'tools\'" → use android-actions/setup-android@v4 or newer.',
      'Gradle JVM errors → Java 21 must be the default (actions/setup-java@v5).',
      'TypeScript errors → run pnpm type-check locally first.',
    ],
  },
  {
    id: 'assistant-scope',
    title: 'What this assistant can do',
    keywords: [
      'who are you', 'what can you do', 'help', 'scope', 'assistant', 'chatbot', 'bot',
      'what can i ask', 'how do you work',
    ],
    summary:
      'I am the built-in CLIPVERSE Assistant. I know every screen and integration in this app — from the clipping pipeline to social publishing, analytics, admin and setup. Answers come from a fixed knowledge base: no general knowledge, no guessing, no credentials.',
    steps: [
      'Ask about any screen: Discover, Sources, Clipping Jobs, Clips Library, Publishing, Social Accounts, Analytics, AI Intelligence, Engines, Notifications, Connections, Settings, Users & Usage.',
      'Ask about keys: AI providers, clipping engines, social OAuth, or the Supabase URL and anon key.',
      'Ask about problems: jobs stuck, publishing failed, no analytics, worker offline, access revoked, updates.',
      'Off-topic questions get an honest "I can only help with CLIPVERSE" reply.',
      'Everything I say comes from documentation in this repository, so it matches your build.',
    ],
  },
];

const SYNONYMS: Record<string, string> = {
  db: 'database',
  supa: 'supabase',
  supabasejs: 'supabase',
  app: 'application',
  auth: 'authentication',
  perms: 'permission',
  perm: 'permission',
  err: 'error',
  apks: 'apk',
  androidapp: 'apk android',
  env: 'environment',
  cfg: 'config',
  pwd: 'password',
  signup: 'sign up',
  login: 'sign in',
};

function normalize(input: string): string {
  let text = input.toLowerCase();
  // Expand a few high-value abbreviations before stripping punctuation.
  for (const [short, full] of Object.entries(SYNONYMS)) {
    text = text.replace(new RegExp(`\\b${short}\\b`, 'g'), full);
  }
  return text
    .replace(/[^a-z0-9+#_.:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreTopic(topic: KnowledgeAnswer, query: string): number {
  let score = 0;
  const titleWords = normalize(topic.title).split(' ');
  for (const word of titleWords) {
    if (word.length > 3 && query.includes(word)) score += 1;
  }
  for (const keyword of topic.keywords) {
    const k = normalize(keyword);
    if (!k) continue;
    if (query.includes(k)) {
      // Longer, more specific phrases are much stronger signals than single words.
      const words = k.split(' ').length;
      score += words * 2 + Math.min(k.length / 12, 2);
    }
  }
  return score;
}

export interface AssistantMatch {
  answer: KnowledgeAnswer | null;
  suggestions: KnowledgeAnswer[];
}

/**
 * Only returns an answer when the question actually matches a curated topic.
 * Anything else returns `answer: null`, which the UI turns into a refusal.
 */
export function findAnswer(rawQuery: string): AssistantMatch {
  const query = normalize(rawQuery);
  if (!query) return { answer: null, suggestions: defaultSuggestions() };

  const ranked = KNOWLEDGE
    .map(topic => ({ topic, score: scoreTopic(topic, query) }))
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  // A single generic word overlap is not enough to claim an answer.
  if (!best || best.score < 2) {
    return { answer: null, suggestions: ranked.slice(0, 3).map(r => r.topic) };
  }

  const suggestions = ranked
    .slice(1, 4)
    .filter(r => r.score > 0 && r.topic.id !== best.topic.id)
    .map(r => r.topic);

  return { answer: best.topic, suggestions };
}

export function defaultSuggestions(): KnowledgeAnswer[] {
  return ['app-tour', 'ai-provider-keys', 'create-supabase-project', 'get-api-credentials']
    .map(id => KNOWLEDGE.find(topic => topic.id === id))
    .filter((topic): topic is KnowledgeAnswer => Boolean(topic));
}

export function isGreeting(rawQuery: string): boolean {
  const query = normalize(rawQuery);
  return /^(hi|hello|hey|yo|help|start|good (morning|afternoon|evening))\b/.test(query);
}
