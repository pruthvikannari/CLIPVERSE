import React, { useEffect, useState } from 'react';
import {
  Link2, Sparkles, CheckCircle, XCircle, AlertCircle, Eye, EyeOff,
  Trash2, RefreshCw, ExternalLink, Shield, Database, Brain, Cpu, Share2, X, HelpCircle
} from 'lucide-react';
import { PageHeader, Section, Badge, LoadingRegion, Skeleton } from '../components/ui';
import { WorkspaceDbProvisioner } from '../components/connections/WorkspaceDbProvisioner';
import { supabase, getSupabaseConfig } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface CredentialGuide {
  title: string;
  whatItIs: string;
  whereToGet: string;
  steps: string[];
  permissionsNeeded: string[];
  troubleshooting: string[];
  docsUrl: string;
  docsLabel: string;
}

interface ConnectionField {
  key: string;
  label: string;
  category: 'backend' | 'ai' | 'social';
  placeholder: string;
  isSecret: boolean;
  storageType: 'client_local' | 'backend_vault';
  guide: CredentialGuide;
}

const CONNECTION_FIELDS: ConnectionField[] = [
  {
    key: 'worker_webhook_url',
    label: 'Cloud Worker Endpoint URL',
    category: 'backend',
    placeholder: 'https://worker.yourdomain.com',
    isSecret: false,
    storageType: 'backend_vault',
    guide: {
      title: 'Cloud Worker Endpoint URL',
      whatItIs: 'The base URL of your 24/7 FFmpeg & AI video processing worker (e.g., Railway, Fly.io, or VPS).',
      whereToGet: 'Your cloud hosting dashboard (Railway / Render / Fly.io / VPS domain).',
      steps: [
        'Deploy the services/worker service to a cloud host with FFmpeg installed.',
        'Copy the HTTPS service URL provided by your host.',
        'Paste the URL here so Supabase Edge Functions can trigger and check worker health.',
      ],
      permissionsNeeded: ['Must expose HTTPS /health endpoint for status checks.'],
      troubleshooting: [
        'Ensure port 3002 (or host assigned PORT) is publicly reachable over HTTPS.',
        'Verify WORKER_SHARED_SECRET matches between Supabase and the worker.',
      ],
      docsUrl: 'https://docs.railway.app',
      docsLabel: 'Cloud Worker Hosting Docs',
    },
  },
  {
    key: 'gemini_api_key',
    label: 'Google Gemini API Key (Free Tier)',
    category: 'ai',
    placeholder: 'AIzaSy...',
    isSecret: true,
    storageType: 'backend_vault',
    guide: {
      title: 'Google Gemini API Key (Free)',
      whatItIs: 'Free-tier AI key for highlight detection, hook scoring, and caption generation using Gemini Flash.',
      whereToGet: 'aistudio.google.com → Get API key → Create API key.',
      steps: [
        'Sign in to Google AI Studio (aistudio.google.com) with your Google account.',
        'Click "Get API key" → "Create API key".',
        'Copy the key and paste it here — no credit card required for the free tier.',
      ],
      permissionsNeeded: ['Free tier access to Gemini 2.5 Flash / 2.0 Flash.'],
      troubleshooting: [
        'If rate-limited on free tier, wait a few seconds or pair with Groq.',
      ],
      docsUrl: 'https://aistudio.google.com/apikey',
      docsLabel: 'Google AI Studio',
    },
  },
  {
    key: 'groq_api_key',
    label: 'Groq API Key (Free Whisper & Llama 3.3)',
    category: 'ai',
    placeholder: 'gsk_...',
    isSecret: true,
    storageType: 'backend_vault',
    guide: {
      title: 'Groq API Key (Free)',
      whatItIs: 'Ultra-fast free-tier AI API for Whisper speech-to-text captions and Llama 3.3 highlight analysis.',
      whereToGet: 'console.groq.com → API Keys → Create API Key.',
      steps: [
        'Sign in at console.groq.com (free, no credit card needed).',
        'Open API Keys → Create API Key.',
        'Copy and paste the gsk_... key here.',
      ],
      permissionsNeeded: ['Free tier access to whisper-large-v3 and llama-3.3-70b-versatile.'],
      troubleshooting: [
        'Ensure the key starts with gsk_ and has no extra spaces.',
      ],
      docsUrl: 'https://console.groq.com/keys',
      docsLabel: 'Groq Console',
    },
  },
  {
    key: 'huggingface_api_key',
    label: 'Hugging Face Token (Free Inference)',
    category: 'ai',
    placeholder: 'hf_...',
    isSecret: true,
    storageType: 'backend_vault',
    guide: {
      title: 'Hugging Face Access Token (Free)',
      whatItIs: 'Free serverless inference API for open-source speech and text models.',
      whereToGet: 'huggingface.co → Settings → Access Tokens → Create new token.',
      steps: [
        'Sign in at huggingface.co.',
        'Go to Settings → Access Tokens and create a Read / Inference token.',
        'Paste the hf_... token here.',
      ],
      permissionsNeeded: ['Inference Providers / Read scope.'],
      troubleshooting: [
        'Some models take a few seconds to warm up on the free tier.',
      ],
      docsUrl: 'https://huggingface.co/settings/tokens',
      docsLabel: 'Hugging Face Tokens',
    },
  },
  {
    key: 'openrouter_api_key',
    label: 'OpenRouter API Key (Free Models)',
    category: 'ai',
    placeholder: 'sk-or-v1-...',
    isSecret: true,
    storageType: 'backend_vault',
    guide: {
      title: 'OpenRouter API Key (Free Models)',
      whatItIs: 'Single free-tier key giving access to multiple free `:free` LLMs for transcript analysis.',
      whereToGet: 'openrouter.ai → Keys → Create Key.',
      steps: [
        'Sign in at openrouter.ai.',
        'Open Keys → Create Key and paste it here.',
      ],
      permissionsNeeded: ['Free models (:free suffix) require no paid balance.'],
      troubleshooting: [
        'Make sure your chosen model uses a :free variant.',
      ],
      docsUrl: 'https://openrouter.ai/keys',
      docsLabel: 'OpenRouter Keys',
    },
  },
  {
    key: 'youtube_client_id',
    label: 'YouTube OAuth Client ID',
    category: 'social',
    placeholder: 'xxxx.apps.googleusercontent.com',
    isSecret: false,
    storageType: 'backend_vault',
    guide: {
      title: 'YouTube Data API v3 OAuth Client ID',
      whatItIs: 'Google Cloud OAuth identifier allowing CLIPVERSE to upload Shorts directly to your YouTube channels.',
      whereToGet: 'console.cloud.google.com → APIs & Services → Credentials → OAuth 2.0 Client IDs.',
      steps: [
        'Open Google Cloud Console and create/select a project.',
        'Enable "YouTube Data API v3" in API Library.',
        'Configure OAuth Consent Screen and add scope: youtube.upload.',
        'Create an OAuth 2.0 Web Application Client ID and paste it here.',
      ],
      permissionsNeeded: [
        'https://www.googleapis.com/auth/youtube.upload',
        'https://www.googleapis.com/auth/youtube.readonly',
      ],
      troubleshooting: [
        'Unverified Google apps restrict uploads to private/test users until Google app verification completes.',
        'Ensure your Redirect URI matches your Supabase Edge Function callback URL.',
      ],
      docsUrl: 'https://developers.google.com/youtube/v3/guides/uploading_a_video',
      docsLabel: 'YouTube Upload API Docs',
    },
  },
  {
    key: 'youtube_client_secret',
    label: 'YouTube OAuth Client Secret',
    category: 'social',
    placeholder: 'GOCSPX-...',
    isSecret: true,
    storageType: 'backend_vault',
    guide: {
      title: 'YouTube OAuth Client Secret',
      whatItIs: 'Confidential Google OAuth secret stored strictly in the backend vault for token exchange.',
      whereToGet: 'Google Cloud Console → Credentials → Select your OAuth 2.0 Client → Client Secret.',
      steps: [
        'Open the same OAuth 2.0 Client ID you created in Google Cloud Console.',
        'Copy the "Client secret" string.',
        'Save here — it is encrypted in the backend and never exposed to Android.',
      ],
      permissionsNeeded: ['Paired with YouTube OAuth Client ID.'],
      troubleshooting: [
        'invalid_client error means Client ID and Client Secret do not match.',
      ],
      docsUrl: 'https://console.cloud.google.com/apis/credentials',
      docsLabel: 'Google Cloud Credentials',
    },
  },
  {
    key: 'tiktok_client_key',
    label: 'TikTok Client Key & Secret',
    category: 'social',
    placeholder: 'aw... (Client Key)',
    isSecret: true,
    storageType: 'backend_vault',
    guide: {
      title: 'TikTok Content Posting API Credentials',
      whatItIs: 'Credentials for posting vertical videos automatically via TikTok Content Posting API.',
      whereToGet: 'developers.tiktok.com → Manage Apps → Create App → Content Posting API.',
      steps: [
        'Register at developers.tiktok.com and create an app.',
        'Add "Login Kit" and "Content Posting API" products.',
        'Request video.publish scope and submit for TikTok app review.',
        'Copy your Client Key (and Client Secret in backend) here.',
      ],
      permissionsNeeded: ['video.upload', 'video.publish', 'user.info.basic'],
      troubleshooting: [
        'TikTok restricts public automated posting until your app passes TikTok Review.',
        'In sandbox mode, posts are visible only as drafts or private.',
      ],
      docsUrl: 'https://developers.tiktok.com/doc/content-posting-api-get-started',
      docsLabel: 'TikTok Content Posting Docs',
    },
  },
  {
    key: 'meta_app_credentials',
    label: 'Meta App ID / Secret (IG & FB Reels)',
    category: 'social',
    placeholder: 'Meta App ID (for Instagram & Facebook Reels)',
    isSecret: true,
    storageType: 'backend_vault',
    guide: {
      title: 'Meta Graph API Credentials (Instagram & Facebook Reels)',
      whatItIs: 'Meta App credentials for publishing Reels to Instagram Business/Creator accounts and Facebook Pages.',
      whereToGet: 'developers.facebook.com → My Apps → Create App (Business type).',
      steps: [
        'Create a Business App at developers.facebook.com.',
        'Add "Instagram Graph API" and "Facebook Login for Business".',
        'Complete App Review for instagram_content_publish and pages_manage_posts.',
        'Paste your App ID here (store App Secret in backend vault).',
      ],
      permissionsNeeded: ['instagram_basic', 'instagram_content_publish', 'pages_show_list', 'pages_manage_posts'],
      troubleshooting: [
        'Personal Instagram accounts are NOT supported — account must be Professional (Creator or Business) linked to a Facebook Page.',
      ],
      docsUrl: 'https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media',
      docsLabel: 'Instagram Reels API Docs',
    },
  },
];

const CATEGORY_META = {
  backend: { title: 'Cloud Worker', icon: <Database size={16} className="text-brand-accent-soft" /> },
  ai:      { title: 'Free AI & Transcription APIs', icon: <Brain size={16} className="text-brand-blue" /> },
  social:  { title: 'Social Media Publishing APIs', icon: <Share2 size={16} className="text-brand-pink" /> },
};

interface VaultRecord {
  key_name: string;
  masked_preview: string;
  is_connected: boolean;
  last_tested_at: string | null;
  last_error: string | null;
}

export function ConnectionsPage() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';

  const [values, setValues] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [statuses, setStatuses] = useState<Record<string, { connected: boolean; masked?: string; error?: string | null; testing?: boolean; saving?: boolean }>>({});
  const [activeGuide, setActiveGuide] = useState<ConnectionField | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadInitialState().finally(() => {
      if (!cancelled) setIsLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  async function loadInitialState() {
    const supa = getSupabaseConfig();
    const initialValues: Record<string, string> = {};
    const initialStatuses: typeof statuses = {};

    // Fetch backend vault statuses if Supabase is connected
    if (supa.isConfigured) {
      try {
        const { data, error } = await supabase.functions.invoke('manage-secrets', {
          body: { action: 'list' },
        });
        if (!error && Array.isArray(data?.credentials)) {
          for (const rec of data.credentials as VaultRecord[]) {
            initialStatuses[rec.key_name] = {
              connected: rec.is_connected,
              masked: rec.masked_preview,
              error: rec.last_error,
            };
          }
        }
      } catch {
        // Edge function may not be deployed yet — stay honest
      }
    }

    setValues(initialValues);
    setStatuses(initialStatuses);
  }

  async function handleSave(field: ConnectionField) {
    const rawValue = (values[field.key] || '').trim();
    if (!rawValue) {
      setStatuses(s => ({ ...s, [field.key]: { ...s[field.key], connected: false, error: 'Value cannot be empty.' } }));
      return;
    }

    setStatuses(s => ({ ...s, [field.key]: { ...s[field.key], saving: true, error: null } }));

    if (field.storageType === 'client_local') {
      if (field.key === 'supabase_url') {
        if (!rawValue.startsWith('https://')) {
          setStatuses(s => ({ ...s, [field.key]: { connected: false, saving: false, error: 'URL must start with https://' } }));
          return;
        }
        localStorage.setItem('cv_supabase_url', rawValue);
      } else if (field.key === 'supabase_anon_key') {
        localStorage.setItem('cv_supabase_key', rawValue);
      }
      setStatuses(s => ({ ...s, [field.key]: { connected: true, saving: false, error: null } }));
      setBannerMessage({ type: 'success', text: `${field.label} saved. Reload app if switching Supabase projects.` });
      return;
    }

    // Backend Vault storage via Supabase Edge Function
    if (!getSupabaseConfig().isConfigured) {
      setStatuses(s => ({ ...s, [field.key]: { connected: false, saving: false, error: 'Connect Supabase first before saving backend secrets.' } }));
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('manage-secrets', {
        body: { action: 'upsert', keyName: field.key, value: rawValue },
      });

      if (error || data?.error) {
        throw new Error(error?.message || data?.error || 'Failed to save to backend vault.');
      }

      setValues(v => ({ ...v, [field.key]: '' })); // Clear secret from frontend memory after vault save
      setStatuses(s => ({
        ...s,
        [field.key]: {
          connected: true,
          masked: data?.masked_preview || '••••' + rawValue.slice(-4),
          saving: false,
          error: null,
        },
      }));
      setBannerMessage({ type: 'success', text: `${field.label} encrypted and saved to backend vault.` });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach manage-secrets Edge Function.';
      setStatuses(s => ({ ...s, [field.key]: { ...s[field.key], saving: false, error: msg } }));
    }
  }

  async function handleTest(field: ConnectionField) {
    setStatuses(s => ({ ...s, [field.key]: { ...s[field.key], testing: true, error: null } }));

    if (field.key === 'supabase_url' || field.key === 'supabase_anon_key') {
      const url = (values['supabase_url'] || getSupabaseConfig().url).trim();
      const key = (values['supabase_anon_key'] || getSupabaseConfig().anonKey).trim();
      if (!url.startsWith('https://') || !key) {
        setStatuses(s => ({ ...s, [field.key]: { connected: false, testing: false, error: 'Enter both Supabase URL and Anon Key to test.' } }));
        return;
      }
      try {
        const res = await fetch(`${url}/rest/v1/`, {
          headers: { apikey: key, Authorization: `Bearer ${key}` },
        });
        if (res.ok || res.status === 200 || res.status === 404) {
          setStatuses(s => ({ ...s, [field.key]: { connected: true, testing: false, error: null } }));
          setBannerMessage({ type: 'success', text: 'Supabase connection verified successfully!' });
        } else {
          throw new Error(`HTTP ${res.status}: Verify your URL and Anon Key.`);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Network error reaching Supabase.';
        setStatuses(s => ({ ...s, [field.key]: { connected: false, testing: false, error: msg } }));
      }
      return;
    }

    // Backend credential verification via Edge Function
    if (!getSupabaseConfig().isConfigured) {
      setStatuses(s => ({ ...s, [field.key]: { ...s[field.key], testing: false, error: 'Connect Supabase first to test backend credentials.' } }));
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('manage-secrets', {
        body: { action: 'test', keyName: field.key },
      });
      if (error || data?.error || !data?.ok) {
        throw new Error(error?.message || data?.error || 'Connection test failed.');
      }
      setStatuses(s => ({ ...s, [field.key]: { ...s[field.key], connected: true, testing: false, error: null } }));
      setBannerMessage({ type: 'success', text: `${field.label} verified successfully!` });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Test failed — check credentials or deploy manage-secrets Edge Function.';
      setStatuses(s => ({ ...s, [field.key]: { ...s[field.key], testing: false, error: msg } }));
    }
  }

  async function handleRemove(field: ConnectionField) {
    if (!confirm(`Remove ${field.label}? Services relying on this credential will stop working.`)) return;

    if (field.storageType === 'client_local') {
      localStorage.removeItem(field.key === 'supabase_url' ? 'cv_supabase_url' : 'cv_supabase_key');
      setValues(v => ({ ...v, [field.key]: '' }));
      setStatuses(s => ({ ...s, [field.key]: { connected: false, error: null } }));
      return;
    }

    try {
      await supabase.functions.invoke('manage-secrets', {
        body: { action: 'delete', keyName: field.key },
      });
      setValues(v => ({ ...v, [field.key]: '' }));
      setStatuses(s => ({ ...s, [field.key]: { connected: false, masked: undefined, error: null } }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to remove secret.';
      setStatuses(s => ({ ...s, [field.key]: { ...s[field.key], error: msg } }));
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Connections & API Keys"
        subtitle="Securely connect your database, AI providers, engines, and social APIs"
      />

      {/* Security Notice */}
      <div className="card p-4 mb-5 flex items-start gap-3 border-brand-accent/20 bg-brand-accent/5">
        <Shield size={18} className="text-brand-accent-soft shrink-0 mt-0.5" />
        <div className="text-xs text-text-secondary leading-relaxed">
          <strong className="text-text-primary">Backend Secret Protection:</strong>{' '}
          Sensitive API keys and OAuth secrets are encrypted and stored strictly in your Supabase backend vault — never hardcoded in the APK or GitHub. Tap the <Sparkles size={11} className="inline text-brand-accent-soft" /> AI Helper icon beside any field for step-by-step setup instructions.
        </div>
      </div>

      {!isAdmin && (
        <div className="p-3 rounded-xl bg-status-warning/10 border border-status-warning/20 mb-5 flex items-start gap-2">
          <AlertCircle size={15} className="text-status-warning shrink-0 mt-0.5" />
          <p className="text-status-warning text-xs">
            Only Admins can modify system-wide AI and engine keys. You can view connection status below.
          </p>
        </div>
      )}

      {bannerMessage && (
        <div className={`p-3 rounded-xl border mb-5 flex items-center justify-between gap-2 ${
          bannerMessage.type === 'success'
            ? 'bg-status-success/10 border-status-success/20 text-status-success'
            : 'bg-status-error/10 border-status-error/20 text-status-error'
        }`}>
          <p className="text-xs font-medium">{bannerMessage.text}</p>
          <button onClick={() => setBannerMessage(null)}><X size={14} /></button>
        </div>
      )}

      {/* Per-user workspace database: stored centrally, restored on any device */}
      <WorkspaceDbProvisioner />

      {/* Render Categories */}
      {isLoading ? (
        <LoadingRegion label="Loading connection status">
          <div className="space-y-6">
            {[0, 1, 2, 3].map(group => (
              <div key={group}>
                <Skeleton rounding="full" className="h-3 w-40 mb-3" />
                <div className="space-y-3">
                  {[0, 1].map(field => (
                    <div key={field} className="card p-4">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <Skeleton rounding="full" className="h-3 w-1/3" />
                        <Skeleton rounding="full" className="h-5 w-24" />
                      </div>
                      <Skeleton className="h-10 w-full mb-3" />
                      <div className="flex gap-2">
                        <Skeleton rounding="full" className="h-8 w-16" />
                        <Skeleton rounding="full" className="h-8 w-28" />
                        <Skeleton rounding="full" className="h-8 w-20" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </LoadingRegion>
      ) : (
        (Object.keys(CATEGORY_META) as Array<keyof typeof CATEGORY_META>).map(categoryKey => {
        const meta = CATEGORY_META[categoryKey];
        const fields = CONNECTION_FIELDS.filter(f => f.category === categoryKey);

        return (
          <Section
            key={categoryKey}
            title={meta.title}
            action={<div className="p-1.5 rounded-lg bg-bg-elevated">{meta.icon}</div>}
          >
            <div className="space-y-3">
              {fields.map(field => {
                const st = statuses[field.key] || { connected: false };
                const isRevealed = Boolean(revealed[field.key]);
                const val = values[field.key] || '';
                const canEdit = isAdmin || field.storageType === 'client_local';

                return (
                  <div key={field.key} className="card p-5 space-y-3">
                    {/* Header Row — wraps cleanly so full API names are never truncated */}
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="text-text-primary text-sm font-semibold break-words leading-snug">{field.label}</span>
                        <button
                          type="button"
                          onClick={() => setActiveGuide(field)}
                          title="Open AI Setup Assistant"
                          className="p-1.5 rounded-lg bg-brand-accent/15 text-brand-accent-soft hover:bg-brand-accent/25 transition-colors shrink-0 flex items-center gap-1"
                        >
                          <Sparkles size={13} />
                          <span className="text-[11px] font-semibold hidden sm:inline">AI Help</span>
                        </button>
                      </div>
                      <Badge variant={st.connected ? 'success' : 'default'}>
                        {st.connected ? 'Connected' : 'Disconnected'}
                      </Badge>
                    </div>

                    {/* Masked preview if stored in vault */}
                    {st.connected && st.masked && !val && (
                      <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-bg-elevated border border-border-subtle mb-2.5">
                        <span className="text-xs font-mono text-text-secondary">Vault Secret: {st.masked}</span>
                        <span className="text-[11px] text-status-success flex items-center gap-1">
                          <CheckCircle size={11} /> Encrypted
                        </span>
                      </div>
                    )}

                    {/* Input Row */}
                    <div className="relative mb-2.5">
                      <input
                        type={field.isSecret && !isRevealed ? 'password' : 'text'}
                        value={val}
                        disabled={!canEdit}
                        onChange={e => setValues(v => ({ ...v, [field.key]: e.target.value }))}
                        placeholder={st.masked ? 'Enter new value to replace existing secret...' : field.placeholder}
                        className="input-field pr-11 text-sm font-mono"
                        autoCapitalize="none"
                        autoCorrect="off"
                      />
                      {field.isSecret && (
                        <button
                          type="button"
                          onClick={() => setRevealed(r => ({ ...r, [field.key]: !r[field.key] }))}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-primary"
                        >
                          {isRevealed ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      )}
                    </div>

                    {/* Error Message */}
                    {st.error && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg bg-status-error/10 border border-status-error/20 mb-2.5">
                        <XCircle size={14} className="text-status-error shrink-0 mt-0.5" />
                        <p className="text-status-error text-xs">{st.error}</p>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleSave(field)}
                          disabled={st.saving}
                          className="btn-primary py-2 px-3.5 text-xs"
                        >
                          {st.saving ? 'Saving...' : st.connected ? 'Update' : 'Save'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleTest(field)}
                        disabled={st.testing}
                        className="btn-secondary py-2 px-3.5 text-xs"
                      >
                        <RefreshCw size={13} className={st.testing ? 'animate-spin' : ''} />
                        {st.testing ? 'Testing...' : 'Test Connection'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveGuide(field)}
                        className="btn-secondary py-2 px-3 text-xs"
                      >
                        <HelpCircle size={13} /> Guide
                      </button>
                      {canEdit && st.connected && (
                        <button
                          type="button"
                          onClick={() => handleRemove(field)}
                          className="p-2 rounded-lg text-status-error hover:bg-status-error/10 ml-auto transition-colors"
                          title="Remove Credential"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>
        );
        })
      )}

      {/* AI Setup Assistant Modal */}
      {activeGuide && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-bg-secondary border border-border-subtle w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[85vh] flex flex-col overflow-hidden animate-slide-up">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-border-default">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-brand-accent/20 flex items-center justify-center">
                  <Sparkles size={16} className="text-brand-accent-soft" />
                </div>
                <div>
                  <h3 className="text-text-primary font-bold text-sm">{activeGuide.guide.title}</h3>
                  <p className="text-text-muted text-xs">AI Credential Assistant</p>
                </div>
              </div>
              <button
                onClick={() => setActiveGuide(null)}
                className="p-2 rounded-lg hover:bg-bg-hover text-text-secondary"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto space-y-4 text-xs">
              <div>
                <p className="text-text-muted font-semibold uppercase tracking-wider mb-1">What is this credential?</p>
                <p className="text-text-secondary leading-relaxed">{activeGuide.guide.whatItIs}</p>
              </div>

              <div>
                <p className="text-text-muted font-semibold uppercase tracking-wider mb-1">Where to obtain it</p>
                <p className="text-text-primary bg-bg-card p-2.5 rounded-xl border border-border-default">
                  {activeGuide.guide.whereToGet}
                </p>
              </div>

              <div>
                <p className="text-text-muted font-semibold uppercase tracking-wider mb-1.5">Step-by-step instructions</p>
                <ol className="space-y-1.5 list-decimal list-inside text-text-secondary">
                  {activeGuide.guide.steps.map((step, i) => (
                    <li key={i} className="leading-relaxed">{step}</li>
                  ))}
                </ol>
              </div>

              <div>
                <p className="text-text-muted font-semibold uppercase tracking-wider mb-1">Required Permissions / Scopes</p>
                <ul className="space-y-1">
                  {activeGuide.guide.permissionsNeeded.map((perm, i) => (
                    <li key={i} className="text-status-info flex items-start gap-1.5">
                      <CheckCircle size={12} className="mt-0.5 shrink-0" />
                      <span>{perm}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-text-muted font-semibold uppercase tracking-wider mb-1">Troubleshooting Errors</p>
                <ul className="space-y-1">
                  {activeGuide.guide.troubleshooting.map((tip, i) => (
                    <li key={i} className="text-status-warning flex items-start gap-1.5">
                      <AlertCircle size={12} className="mt-0.5 shrink-0" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-border-default flex items-center gap-2 safe-bottom">
              <a
                href={activeGuide.guide.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary flex-1 py-2.5 text-xs"
              >
                <ExternalLink size={14} /> Open {activeGuide.guide.docsLabel}
              </a>
              <button
                type="button"
                onClick={() => setActiveGuide(null)}
                className="btn-secondary py-2.5 px-4 text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
