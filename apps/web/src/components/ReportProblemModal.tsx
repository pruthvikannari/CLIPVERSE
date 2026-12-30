import React, { useEffect, useState } from 'react';
import { X, AlertTriangle, CheckCircle2, Paperclip, Send, Loader2 } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useUpdates } from '../contexts/UpdateContext';

const CATEGORIES = [
  'Bug / Technical Issue',
  'App Crashing',
  'Login / Authentication',
  'Video Clipping Problem',
  'Video Upload Problem',
  'AI Processing Error',
  'Social Media Integration',
  'UI / Design Issue',
  'Performance / Slow Loading',
  'Privacy / Data Concern',
  'Feature Request',
  'Other',
] as const;

const REQUEST_TYPES = [
  'Bug Report',
  'Technical Support',
  'Feature Request',
  'UI/UX Feedback',
  'Account Assistance',
  'Privacy / Data Rights Request',
  'General Feedback',
  'Other',
] as const;

export interface ReportPrefill {
  category?: string;
  requestType?: string;
}

function generateTicketId(): string {
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `CV-${stamp}-${random}`;
}

export function ReportProblemModal({
  open,
  onClose,
  prefill,
}: {
  open: boolean;
  onClose: () => void;
  prefill?: ReportPrefill | null;
}) {
  const { user, profile } = useAuth();
  const { current } = useUpdates();
  const location = useLocation();

  const [reporterName, setReporterName] = useState('');
  const [reporterEmail, setReporterEmail] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [requestType, setRequestType] = useState<string>(REQUEST_TYPES[0]);
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [expectedBehavior, setExpectedBehavior] = useState('');
  const [actualBehavior, setActualBehavior] = useState('');
  const [stepsToReproduce, setStepsToReproduce] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setReporterName(prev => prev || profile?.display_name || user?.email?.split('@')[0] || '');
    setReporterEmail(prev => prev || profile?.email || user?.email || '');
  }, [open, profile, user]);

  useEffect(() => {
    if (!open || !prefill) return;
    if (prefill.category && (CATEGORIES as readonly string[]).includes(prefill.category)) {
      setCategory(prefill.category);
    }
    if (prefill.requestType && (REQUEST_TYPES as readonly string[]).includes(prefill.requestType)) {
      setRequestType(prefill.requestType);
    }
  }, [open, prefill]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const platform = Capacitor.getPlatform();
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';

  const resetAndClose = () => {
    setSubmittedTicket(null);
    setError(null);
    setSummary('');
    setDescription('');
    setExpectedBehavior('');
    setActualBehavior('');
    setStepsToReproduce('');
    setScreenshotFile(null);
    onClose();
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    if (!reporterName.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!summary.trim()) {
      setError('Please enter a brief problem summary.');
      return;
    }
    if (!description.trim()) {
      setError('Please describe what went wrong.');
      return;
    }

    setSubmitting(true);
    setError(null);

    const ticketId = generateTicketId();
    let screenshotUrl: string | null = null;

    try {
      if (screenshotFile && user?.id) {
        const ext = screenshotFile.name.split('.').pop() || 'png';
        const path = `reports/${user.id}/${ticketId}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('clipverse-media')
          .upload(path, screenshotFile, { upsert: true });
        if (!uploadErr) {
          screenshotUrl = path;
        }
      }

      const payload = {
        ticket_id: ticketId,
        user_id: user?.id ?? null,
        reporter_name: reporterName.trim(),
        reporter_email: reporterEmail.trim() || null,
        category,
        request_type: requestType,
        summary: summary.trim(),
        description: description.trim(),
        expected_behavior: expectedBehavior.trim() || null,
        actual_behavior: actualBehavior.trim() || null,
        steps_to_reproduce: stepsToReproduce.trim() || null,
        screenshot_url: screenshotUrl,
        app_version: current.version,
        device_model: platform,
        os_info: userAgent.slice(0, 180),
        current_screen: location.pathname,
        diagnostics: {
          timestamp: new Date().toISOString(),
          platform,
          screen: location.pathname,
          appVersion: current.version,
        },
        status: 'pending' as const,
      };

      const { error: insertErr } = await supabase
        .from('problem_reports')
        .insert(payload);

      if (insertErr) {
        throw new Error(insertErr.message || 'Could not save report. Please try again.');
      }

      setSubmittedTicket(ticketId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to submit report. Your details are preserved — please retry.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Report a Problem"
    >
      <div className="w-full sm:max-w-lg bg-bg-secondary border border-border-default rounded-t-[1.75rem] sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4 border-b border-border-default shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-text-primary">Report a Problem</h2>
            <p className="text-text-secondary text-xs mt-1">
              Help us improve CLIPVERSE. Tell us what went wrong.
            </p>
          </div>
          <button
            type="button"
            onClick={submittedTicket ? resetAndClose : onClose}
            disabled={submitting}
            className="w-9 h-9 rounded-full border border-border-strong flex items-center justify-center text-text-secondary hover:text-text-primary shrink-0"
            aria-label="Close report form"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        {submittedTicket ? (
          <div className="p-6 text-center space-y-4 overflow-y-auto">
            <div className="w-16 h-16 rounded-full bg-status-success/15 border border-status-success/30 flex items-center justify-center mx-auto">
              <CheckCircle2 size={32} className="text-status-success" />
            </div>
            <div className="space-y-2">
              <h3 className="text-text-primary font-semibold text-base">
                Your report has been submitted successfully!
              </h3>
              <p className="text-text-secondary text-sm">
                Thank you for helping us improve CLIPVERSE.
              </p>
              <div className="inline-block px-4 py-2 rounded-pill bg-brand-accent/15 border border-brand-accent/35 text-brand-accent font-mono text-sm font-bold mt-2">
                Report ID: {submittedTicket}
              </div>
            </div>
            <button
              type="button"
              onClick={resetAndClose}
              className="btn-primary w-full py-3 text-sm mt-4"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-status-error/10 border border-status-error/30 flex items-start gap-2.5 text-status-error text-xs leading-relaxed">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Reporter Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-caps block mb-1.5">Your Name *</label>
                <input
                  type="text"
                  required
                  value={reporterName}
                  onChange={e => setReporterName(e.target.value)}
                  placeholder="Enter your name"
                  className="input-field py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="label-caps block mb-1.5">Email (optional)</label>
                <input
                  type="email"
                  value={reporterEmail}
                  onChange={e => setReporterEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-field py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Category & Request Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-caps block mb-1.5">Category *</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="input-field py-2.5 text-sm"
                >
                  {CATEGORIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-caps block mb-1.5">Request Type *</label>
                <select
                  value={requestType}
                  onChange={e => setRequestType(e.target.value)}
                  className="input-field py-2.5 text-sm"
                >
                  {REQUEST_TYPES.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Problem Description */}
            <div>
              <label className="label-caps block mb-1.5">What is the problem? *</label>
              <input
                type="text"
                required
                value={summary}
                onChange={e => setSummary(e.target.value)}
                placeholder="Brief summary (e.g., Video fails to clip)"
                className="input-field py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="label-caps block mb-1.5">Detailed Explanation *</label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Describe what happened in detail..."
                className="input-field py-2.5 text-sm resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-caps block mb-1.5">Expected Behavior (optional)</label>
                <textarea
                  rows={2}
                  value={expectedBehavior}
                  onChange={e => setExpectedBehavior(e.target.value)}
                  placeholder="What should have happened?"
                  className="input-field py-2 text-xs resize-y"
                />
              </div>
              <div>
                <label className="label-caps block mb-1.5">Actual Behavior (optional)</label>
                <textarea
                  rows={2}
                  value={actualBehavior}
                  onChange={e => setActualBehavior(e.target.value)}
                  placeholder="What actually happened?"
                  className="input-field py-2 text-xs resize-y"
                />
              </div>
            </div>

            <div>
              <label className="label-caps block mb-1.5">Steps to Reproduce (optional)</label>
              <textarea
                rows={2}
                value={stepsToReproduce}
                onChange={e => setStepsToReproduce(e.target.value)}
                placeholder="1. Open... 2. Tap..."
                className="input-field py-2 text-xs resize-y"
              />
            </div>

            {/* Screenshot Attachment */}
            <div>
              <label className="label-caps block mb-1.5">Attach Screenshot (optional)</label>
              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-dashed border-border-default bg-bg-primary/50 cursor-pointer hover:border-brand-accent/40 transition-colors">
                <Paperclip size={16} className="text-brand-accent shrink-0" />
                <span className="text-xs text-text-secondary truncate">
                  {screenshotFile ? screenshotFile.name : 'Tap to choose an image screenshot'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => setScreenshotFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            {/* Auto-captured Diagnostics Notice */}
            <div className="p-3 rounded-xl bg-bg-primary/60 border border-border-subtle text-[11px] text-text-muted space-y-0.5">
              <p className="font-semibold text-text-secondary">Included automatically:</p>
              <p>App v{current.version} · {platform} · Screen: {location.pathname}</p>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="btn-secondary flex-1 py-3 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary flex-1 py-3 text-sm disabled:opacity-60"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                {submitting ? 'Submitting…' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
