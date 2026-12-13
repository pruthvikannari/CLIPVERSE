import React, { useEffect, useState } from 'react';
import {
  Database, CheckCircle, AlertCircle, Copy, ExternalLink,
  RefreshCw, Sparkles, Shield, Play
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Badge } from '../ui';
import {
  WORKSPACE_TEMPLATE_SQL,
  SUPABASE_SQL_EDITOR_URL,
  workspaceTemplatePrefillUrl,
} from '../../lib/workspaceTemplate';

export function WorkspaceDbProvisioner() {
  const [targetUrl, setTargetUrl] = useState('');
  const [targetAnonKey, setTargetAnonKey] = useState('');
  const [supabasePat, setSupabasePat] = useState('');
  const [configured, setConfigured] = useState(false);
  const [isProvisioned, setIsProvisioned] = useState(false);
  const [anonPreview, setAnonPreview] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<'save' | 'provision' | 'verify' | null>(null);

  useEffect(() => {
    supabase.functions
      .invoke('store-user-db', { body: { action: 'get' } })
      .then(({ data, error }) => {
        if (!error && data?.configured) {
          setConfigured(true);
          setTargetUrl(data.targetSupabaseUrl || '');
          setAnonPreview(data.anonKeyPreview || null);
          setIsProvisioned(Boolean(data.isProvisioned));
        }
      })
      .catch(() => {});
  }, []);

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
      setStatusMsg({ type: 'success', text: 'Workspace SQL template copied! Paste it into Supabase SQL Editor and click Run.' });
    } catch {
      setStatusMsg({
        type: 'error',
        text: 'Clipboard is blocked in this browser. Open the prefilled SQL Editor link instead.',
      });
    }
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

          {/* Option B: Copy SQL + Verify */}
          <div className="flex flex-wrap gap-2">
            <a
              href={workspaceTemplatePrefillUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary py-2 px-3 text-xs w-full justify-center"
            >
              <ExternalLink size={13} /> Open Template in SQL Editor
            </a>
            <button type="button" onClick={handleCopySql} className="btn-secondary py-2 px-3 text-xs flex-1">
              <Copy size={13} /> Copy Template SQL
            </button>
            <a
              href={SUPABASE_SQL_EDITOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary py-2 px-3 text-xs"
            >
              <ExternalLink size={13} /> SQL Editor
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
        </div>
      )}
    </div>
  );
}
