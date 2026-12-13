import React, { useEffect, useState } from 'react';
import {
  Database, CheckCircle, AlertCircle, Copy, ExternalLink,
  RefreshCw, Sparkles, Shield, Play, Link2, Eye, EyeOff, Unlink
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Badge } from '../ui';
import { useAuth } from '../../contexts/AuthContext';
import {
  WORKSPACE_TEMPLATE_SQL,
  SUPABASE_SQL_EDITOR_URL,
  WORKSPACE_TEMPLATE_DEVELOP_RAW_URL,
  workspaceTemplateEditorUrl,
} from '../../lib/workspaceTemplate';
import {
  generateWorkspacePassword,
  linkWorkspace,
  setWorkspaceDataPlaneEnabled,
  unlinkWorkspace,
  workspaceAuthEmail,
} from '../../lib/workspace';

export function WorkspaceDbProvisioner() {
  const { user, workspaceConnected, workspaceUrl, workspaceDataPlane, refreshWorkspace } = useAuth();
  const [targetUrl, setTargetUrl] = useState('');
  const [targetAnonKey, setTargetAnonKey] = useState('');
  const [supabasePat, setSupabasePat] = useState('');
  const [configured, setConfigured] = useState(false);
  const [isProvisioned, setIsProvisioned] = useState(false);
  const [anonPreview, setAnonPreview] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<'save' | 'provision' | 'verify' | 'link' | null>(null);
  const [workspaceEmail, setWorkspaceEmail] = useState('');
  const [workspacePassword, setWorkspacePassword] = useState('');
  const [showWorkspacePassword, setShowWorkspacePassword] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  useEffect(() => {
    supabase.functions
      .invoke('store-user-db', { body: { action: 'get' } })
      .then(({ data, error }) => {
        if (!error && data?.configured) {
          setConfigured(true);
          setTargetUrl(data.targetSupabaseUrl || '');
          setAnonPreview(data.anonKeyPreview || null);
          setIsProvisioned(Boolean(data.isProvisioned));
          setWorkspaceEmail(data.workspace?.email || '');
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!workspaceEmail && user) {
      setWorkspaceEmail(workspaceAuthEmail(user.id, user.email));
    }
    if (!workspacePassword) {
      setWorkspacePassword(generateWorkspacePassword());
    }
  }, [user?.id]);

  async function handleSaveTargetDb(e: React.FormEvent) {
    e.preventDefault();
    setBusy('save');
    setStatusMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke('store-user-db', {
        body: {
          action: 'upsert',
          targetSupabaseUrl: targetUrl.trim(),
          targetAnonKey: targetAnonKey.trim(),
        },
      });
      if (error || data?.error) {
        throw new Error(error?.message || data?.error || 'Failed to save database credentials.');
      }
      setConfigured(true);
      setAnonPreview(data.anonKeyPreview);
      setTargetAnonKey('');
      setStatusMsg({ type: 'success', text: 'Target database credentials encrypted and saved to your account.' });
    } catch (err: unknown) {
      setStatusMsg({ type: 'error', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setBusy(null);
    }
  }

  async function handleAutoProvision() {
    if (!supabasePat.trim().startsWith('sbp_')) {
      setStatusMsg({ type: 'error', text: 'Enter a valid Supabase Personal Access Token (starts with sbp_).' });
      return;
    }
    setBusy('provision');
    setStatusMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke('provision-user-db', {
        body: {
          action: 'auto_provision',
          supabasePat: supabasePat.trim(),
          templateSql: WORKSPACE_TEMPLATE_SQL,
        },
      });
      if (error || !data?.ok) {
        throw new Error(error?.message || data?.error || 'Auto-provisioning failed.');
      }
      setSupabasePat('');
      setIsProvisioned(true);
      setStatusMsg({ type: 'success', text: 'All CLIPVERSE tables, columns, and RLS policies created automatically!' });
    } catch (err: unknown) {
      setStatusMsg({ type: 'error', text: err instanceof Error ? err.message : 'Provisioning failed.' });
    } finally {
      setBusy(null);
    }
  }

  async function handleVerify() {
    setBusy('verify');
    setStatusMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke('provision-user-db', {
        body: { action: 'verify' },
      });
      if (error || !data?.ok) {
        throw new Error(error?.message || data?.error || 'Verification failed.');
      }
      setIsProvisioned(true);
      setStatusMsg({ type: 'success', text: 'Target database verified — all required tables are ready!' });
    } catch (err: unknown) {
      setIsProvisioned(false);
      setStatusMsg({ type: 'error', text: err instanceof Error ? err.message : 'Verification failed.' });
    } finally {
      setBusy(null);
    }
  }

  async function handleCopySql() {
    try {
      await navigator.clipboard.writeText(WORKSPACE_TEMPLATE_SQL);
      setStatusMsg({
        type: 'success',
        text: 'Template copied. Open the SQL Editor, long-press the editor, tap Paste, then Run.',
      });
    } catch {
      setStatusMsg({
        type: 'error',
        text: 'Clipboard is blocked. Open the template file link, copy it from there, then paste it in the SQL Editor.',
      });
    }
  }

  async function handleLinkWorkspace() {
    setBusy('link');
    setWorkspaceError(null);
    setStatusMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke('store-user-db', {
        body: { action: 'get', includeSecrets: true },
      });
      if (error || !data?.anonKey) {
        throw new Error('Save your workspace URL and anon key first.');
      }

      const result = await linkWorkspace({
        url: data.targetSupabaseUrl || targetUrl,
        anonKey: data.anonKey,
        email: workspaceEmail,
        password: workspacePassword,
      });

      // Keep the workspace credentials even when the project still requires
      // email confirmation, so the next launch can retry silently.
      if (result.code !== 'invalid_url' && result.code !== 'missing_credentials') {
        await supabase.functions.invoke('store-user-db', {
          body: {
            action: 'link_workspace',
            workspaceAuthEmail: workspaceEmail,
            workspacePassword,
            workspaceUserId: result.userId ?? '',
          },
        });
      }

      if (!result.ok) {
        setWorkspaceError(result.message);
        return;
      }

      refreshWorkspace();
      setStatusMsg({ type: 'success', text: result.message });
    } catch (err: unknown) {
      setWorkspaceError(err instanceof Error ? err.message : 'Could not link this database.');
    } finally {
      setBusy(null);
    }
  }

  async function handleUnlinkWorkspace() {
    setWorkspaceDataPlaneEnabled(false);
    await unlinkWorkspace();
    refreshWorkspace();
    setStatusMsg({ type: 'success', text: 'This device is no longer using the workspace database.' });
  }

  function handleDataPlaneToggle(next: boolean) {
    setWorkspaceDataPlaneEnabled(next);
    refreshWorkspace();
  }

  return (
    <div className="card p-4 mb-6 border-brand-purple/30">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-purple/15 flex items-center justify-center">
            <Database size={18} className="text-brand-purple-light" />
          </div>
          <div>
            <h3 className="text-text-primary font-bold text-sm">Workspace Database (Template Setup)</h3>
            <p className="text-text-muted text-xs">Store your Supabase URL + key, then create the database from the CLIPVERSE template</p>
          </div>
        </div>
        <Badge variant={isProvisioned ? 'success' : configured ? 'warning' : 'default'}>
          {isProvisioned ? 'Provisioned' : configured ? 'Needs Tables' : 'Not Connected'}
        </Badge>
      </div>

      {statusMsg && (
        <div className={`p-3 rounded-xl border mb-3 flex items-start gap-2 text-xs ${
          statusMsg.type === 'success'
            ? 'bg-status-success/10 border-status-success/20 text-status-success'
            : 'bg-status-error/10 border-status-error/20 text-status-error'
        }`}>
          {statusMsg.type === 'success' ? <CheckCircle size={14} className="shrink-0 mt-0.5" /> : <AlertCircle size={14} className="shrink-0 mt-0.5" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <form onSubmit={handleSaveTargetDb} className="space-y-2.5 mb-4">
        <input
          type="url"
          value={targetUrl}
          onChange={e => setTargetUrl(e.target.value)}
          placeholder="Target Supabase URL (https://xxxx.supabase.co)"
          className="input-field text-xs font-mono"
        />
        <input
          type="password"
          value={targetAnonKey}
          onChange={e => setTargetAnonKey(e.target.value)}
          placeholder={anonPreview ? `Saved key: ${anonPreview} (enter new to replace)` : 'Target Supabase Anon Key (eyJ...)'}
          className="input-field text-xs font-mono"
        />
        <button type="submit" disabled={busy === 'save'} className="btn-primary py-2 px-4 text-xs w-full">
          <Shield size={13} /> {busy === 'save' ? 'Encrypting & Saving...' : configured ? 'Update Saved DB Credentials' : 'Save DB Credentials'}
        </button>
      </form>

      {configured && (
        <div className="pt-3 border-t border-border-default space-y-3">
          <p className="text-text-secondary text-xs font-semibold flex items-center gap-1.5">
            <Sparkles size={13} className="text-brand-purple-light" />
            Step 2: Create database from template (no migrations)
          </p>

          {/* Option A: Auto-Provision */}
          <div className="p-3 rounded-xl bg-bg-elevated space-y-2">
            <p className="text-text-primary text-xs font-medium">Option A: One-tap template install (recommended)</p>
            <input
              type="password"
              value={supabasePat}
              onChange={e => setSupabasePat(e.target.value)}
              placeholder="One-time Supabase Access Token (sbp_... — never stored)"
              className="input-field text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleAutoProvision}
              disabled={busy === 'provision'}
              className="btn-primary py-2 px-3 text-xs w-full"
            >
              <Play size={13} /> {busy === 'provision' ? 'Creating Tables...' : 'Auto-Create All Tables Now'}
            </button>
          </div>

          {/* Option B: Copy SQL → SQL Editor → Verify */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopySql}
              className="btn-primary py-2 px-3 text-xs w-full justify-center"
            >
              <Copy size={13} /> Copy Template SQL
            </button>
            <a
              href={workspaceTemplateEditorUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary py-2 px-3 text-xs flex-1 justify-center"
            >
              <ExternalLink size={13} /> Open SQL Editor
            </a>
            <a
              href={WORKSPACE_TEMPLATE_DEVELOP_RAW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary py-2 px-3 text-xs"
            >
              <ExternalLink size={13} /> Template file
            </a>
            <button
              type="button"
              onClick={handleVerify}
              disabled={busy === 'verify'}
              className="btn-secondary py-2 px-3 text-xs flex-1"
            >
              <RefreshCw size={13} className={busy === 'verify' ? 'animate-spin' : ''} />
              {busy === 'verify' ? 'Checking...' : 'Verify Tables'}
            </button>
          </div>

          {/* Step 3: point the app at this database */}
          <div className="pt-3 border-t border-border-default space-y-2">
            <p className="text-text-secondary text-xs font-semibold flex items-center gap-1.5">
              <Link2 size={13} className="text-brand-purple-light" />
              Step 3: Use this database in the app
            </p>

            {workspaceConnected ? (
              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-status-success/10 border border-status-success/20">
                  <p className="text-status-success text-xs font-medium flex items-center gap-1.5">
                    <CheckCircle size={13} /> App linked to {workspaceUrl}
                  </p>
                </div>

                <label className="flex items-start gap-2 p-3 rounded-xl bg-bg-elevated text-xs text-text-secondary">
                  <input
                    type="checkbox"
                    checked={workspaceDataPlane}
                    onChange={e => handleDataPlaneToggle(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="text-text-primary font-medium">Route app data to my database (experimental)</span>
                    <br />
                    Sources, clipping jobs and clips are then read and written in your project. Publishing rows, analytics
                    and engine settings stay on CLIPVERSE&apos;s project, and the cloud worker still polls there — so new jobs
                    created with this on will not be processed until worker support lands. Leave it off for normal use.
                  </span>
                </label>

                <button
                  type="button"
                  onClick={handleUnlinkWorkspace}
                  className="btn-secondary py-2 px-3 text-xs w-full"
                >
                  <Unlink size={13} /> Disconnect this device
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  type="email"
                  value={workspaceEmail}
                  onChange={e => setWorkspaceEmail(e.target.value)}
                  placeholder="Workspace account email"
                  className="input-field text-xs font-mono"
                  autoCapitalize="none"
                />
                <div className="relative">
                  <input
                    type={showWorkspacePassword ? 'text' : 'password'}
                    value={workspacePassword}
                    onChange={e => setWorkspacePassword(e.target.value)}
                    placeholder="Workspace password (min 8 characters)"
                    className="input-field text-xs font-mono pr-10"
                    autoCapitalize="none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowWorkspacePassword(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-text-muted"
                    aria-label={showWorkspacePassword ? 'Hide password' : 'Show password'}
                  >
                    {showWorkspacePassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                <p className="text-text-muted text-[11px] leading-relaxed">
                  CLIPVERSE creates this account inside your own Supabase project (or signs in if it already exists) and
                  keeps the password encrypted in your CLIPVERSE account, so another phone connects after login.
                  Requires &quot;Confirm email&quot; to be off in your project&apos;s Email provider settings.
                </p>
                <button
                  type="button"
                  onClick={handleLinkWorkspace}
                  disabled={busy === 'link'}
                  className="btn-primary py-2 px-3 text-xs w-full"
                >
                  <Link2 size={13} /> {busy === 'link' ? 'Signing in to your database...' : 'Link this app to my database'}
                </button>
                {workspaceError && (
                  <div className="p-2.5 rounded-lg bg-status-error/10 border border-status-error/20 text-status-error text-xs flex items-start gap-2">
                    <AlertCircle size={13} className="shrink-0 mt-0.5" />
                    <span>{workspaceError}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
