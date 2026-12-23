import React, { useEffect, useState } from 'react';
import {
  Brain, Sparkles, Clock, Zap, TrendingUp, BarChart2, AlertCircle, KeyRound, ArrowRight, CheckCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, Section, Badge, StatCard, LoadingRegion, SkeletonCard, SkeletonStatGrid, SkeletonList } from '../components/ui';
import { db } from '../lib/db';
import { supabase } from '../lib/supabase';

/** Free-tier AI providers supported out of the box (no paid API required). */
const MODEL_PROVIDERS = [
  { name: 'Google Gemini 2.5 Flash', purpose: 'Free-tier highlight detection & hook scoring', keyName: 'gemini_api_key' },
  { name: 'Groq Whisper Large v3', purpose: 'Free-tier ultra-fast speech-to-text & captions', keyName: 'groq_api_key' },
  { name: 'Hugging Face Inference', purpose: 'Free open-source speech & text models', keyName: 'huggingface_api_key' },
  { name: 'OpenRouter Free Models', purpose: 'Free-tier transcript & storytelling fallback', keyName: 'openrouter_api_key' },
];

/** Features that only become meaningful once there is enough real data. */
const UNLOCKS = [
  {
    title: 'Best posting times',
    description: 'Learns when your audience watches each platform.',
    icon: <Clock size={16} className="text-brand-blue" />,
  },
  {
    title: 'Optimal clip length',
    description: 'Compares completion rates across clip durations.',
    icon: <Zap size={16} className="text-brand-accent-soft" />,
  },
  {
    title: 'Platform routing',
    description: 'Sends each clip to the platform where it performs best.',
    icon: <TrendingUp size={16} className="text-status-success" />,
  },
  {
    title: 'Caption impact',
    description: 'Measures watch-through with and without captions.',
    icon: <BarChart2 size={16} className="text-status-warning" />,
  },
];

/** Clips needed before performance patterns become trustworthy. */
const INSIGHT_THRESHOLD = 10;

interface ClipRow {
  hook_score: number | null;
  performance_score: number | null;
  has_captions: boolean | null;
}

interface Snapshot {
  totalClips: number;
  scoredClips: number;
  captions: number;
  averageHook: number | null;
  keys: Record<string, boolean>;
}

export function AIIntelligencePage() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [clipsRes, secretsRes] = await Promise.all([
          db().from('clips').select('hook_score, performance_score, has_captions'),
          supabase.functions.invoke('manage-secrets', { body: { action: 'list' } }),
        ]);

        const rows = (clipsRes.data ?? []) as ClipRow[];
        const hookScores = rows
          .map(row => Number(row.hook_score))
          .filter(score => Number.isFinite(score) && score > 0);
        const keys: Record<string, boolean> = {};
        for (const record of secretsRes.data?.credentials ?? []) {
          keys[record.key_name] = Boolean(record.is_connected);
        }

        if (!active) return;
        setSnapshot({
          totalClips: rows.length,
          scoredClips: rows.filter(row => row.performance_score !== null).length,
          captions: rows.filter(row => row.has_captions).length,
          averageHook: hookScores.length
            ? hookScores.reduce((sum, score) => sum + score, 0) / hookScores.length
            : null,
          keys,
        });
      } catch (error: unknown) {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : 'Unable to read AI status.');
      } finally {
        if (active) setIsLoading(false);
      }
    }

    load();
    return () => { active = false; };
  }, []);

  const hasAnyAiKey = Boolean(
    snapshot?.keys.gemini_api_key ||
    snapshot?.keys.groq_api_key ||
    snapshot?.keys.huggingface_api_key ||
    snapshot?.keys.openrouter_api_key ||
    snapshot?.keys.openai_api_key
  );
  const clipCount = snapshot?.totalClips ?? 0;
  const scoredClips = snapshot?.scoredClips ?? 0;
  const captionRate = clipCount > 0 ? Math.round(((snapshot?.captions ?? 0) / clipCount) * 100) : 0;
  const progress = Math.min(100, Math.round((scoredClips / INSIGHT_THRESHOLD) * 100));
  const insightReady = scoredClips >= INSIGHT_THRESHOLD && hasAnyAiKey;

  let statusTone: 'success' | 'warning' | 'info' = 'warning';
  let statusLabel = 'Waiting for a free AI key';
  if (hasAnyAiKey && scoredClips >= INSIGHT_THRESHOLD) {
    statusTone = 'success';
    statusLabel = 'Analysis active';
  } else if (hasAnyAiKey) {
    statusTone = 'info';
    statusLabel = `Waiting for performance data (${scoredClips}/${INSIGHT_THRESHOLD})`;
  }

  const dotClass = {
    success: 'bg-status-success',
    warning: 'bg-status-warning',
    info: 'bg-status-info',
  }[statusTone];

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="AI Intelligence"
        subtitle="What the pipeline knows about your clips — and what it still needs"
      />

      {isLoading ? (
        <LoadingRegion label="Loading AI status">
          <div className="space-y-6">
            <SkeletonCard lines={3} />
            <SkeletonStatGrid count={4} />
            <SkeletonList rows={4} media="icon" lines={2} />
          </div>
        </LoadingRegion>
      ) : (
        <div className="animate-fade-in">
          {loadError && (
            <div className="p-3 rounded-xl bg-status-warning/10 border border-status-warning/20 mb-5 flex items-start gap-2">
              <AlertCircle size={15} className="text-status-warning shrink-0 mt-0.5" />
              <p className="text-status-warning text-xs">{loadError}</p>
            </div>
          )}

          {/* Engine status — derived from the vault and real clip counts. */}
          <div className="card p-4 mb-6 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-accent/10 flex items-center justify-center shrink-0">
              <Brain size={20} className="text-brand-accent-soft" />
            </div>
            <div className="min-w-0">
              <p className="text-text-primary font-semibold text-sm mb-1">AI engine status</p>
              <p className="text-text-secondary text-xs leading-relaxed">
                Transcription and hook detection run in the cloud worker. Recommendations appear only
                after {INSIGHT_THRESHOLD}+ clips have real performance data — nothing here is simulated.
              </p>
              <div className="flex items-center gap-2 mt-2">
                <span className={`w-2 h-2 rounded-full ${dotClass}`} />
                <span className="text-text-secondary text-xs">{statusLabel}</span>
              </div>
              <Link
                to="/connections"
                className="inline-flex items-center gap-1 text-brand-accent hover:text-brand-accent-soft text-xs font-semibold mt-2"
              >
                Connections → AI &amp; Transcription Providers
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>

          {/* Real numbers, not sample copy. */}
          <Section title="Current signal" subtitle="Counted from your own clips">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatCard label="Clips" value={clipCount} hint="In your library" accent />
              <StatCard label="Avg hook score" value={snapshot?.averageHook ? snapshot.averageHook.toFixed(1) : '—'} hint="GPT-4o scoring" />
              <StatCard label="Captioned" value={`${captionRate}%`} hint="Clips with subtitles" />
              <StatCard label="Scored" value={scoredClips} hint="With performance data" />
            </div>
          </Section>

          {/* Readiness */}
          <Section title="Insight readiness" subtitle={`${scoredClips} of ${INSIGHT_THRESHOLD} clips scored`}>
            <div className="card p-4">
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className="text-text-primary text-sm font-medium">Performance dataset</span>
                <span className="text-text-secondary text-xs">{progress}%</span>
              </div>
              <div
                className="h-2 bg-bg-elevated rounded-full overflow-hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                aria-label="Performance dataset progress"
              >
                <div className="h-full bg-gradient-brand rounded-full transition-all" style={{ width: `${progress}%` }} />
              </div>
              <div className="mt-4 space-y-2.5">
                <ReadinessRow
                  done={hasAnyAiKey}
                  label="Free AI provider key saved"
                  detail={hasAnyAiKey ? 'Free AI provider key is connected' : 'Add a free key in Connections'}
                />
                <ReadinessRow
                  done={clipCount > 0}
                  label="Clips generated"
                  detail={`${clipCount} clip${clipCount === 1 ? '' : 's'} available`}
                />
                <ReadinessRow
                  done={scoredClips >= INSIGHT_THRESHOLD}
                  label="Enough scored clips"
                  detail={`${scoredClips}/${INSIGHT_THRESHOLD} with performance data`}
                />
              </div>
            </div>
          </Section>

          {/* What unlocks */}
          <Section title="What unlocks next" subtitle="Rules that will run on your own data">
            <div className="space-y-3">
              {UNLOCKS.map(item => (
                <div key={item.title} className="card p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-bg-elevated flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-text-primary font-semibold text-sm">{item.title}</p>
                        <Badge variant={insightReady ? 'success' : 'default'}>
                          {insightReady ? 'Ready' : 'Locked'}
                        </Badge>
                      </div>
                      <p className="text-text-secondary text-xs leading-relaxed">{item.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* Provider configuration */}
          <Section title="AI model configuration" subtitle="Key status from your encrypted vault">
            <div className="space-y-3">
              {MODEL_PROVIDERS.map(model => {
                const connected = Boolean(snapshot?.keys[model.keyName]);
                return (
                  <div key={model.name} className="card p-4 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-brand-accent/10 flex items-center justify-center shrink-0">
                      <Sparkles size={16} className="text-brand-accent-soft" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-text-primary font-semibold text-sm">{model.name}</p>
                      <p className="text-text-muted text-xs">{model.purpose}</p>
                    </div>
                    <Badge variant={connected ? 'success' : 'warning'}>
                      {connected ? 'Connected' : 'Key required'}
                    </Badge>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 p-3 rounded-xl bg-status-info/10 border border-status-info/20">
              <p className="text-status-info text-xs flex items-start gap-1.5">
                <KeyRound size={12} className="mt-0.5 shrink-0" />
                All AI processing happens in the cloud worker — API keys are never stored in the app bundle.
              </p>
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}

function ReadinessRow({ done, label, detail }: { done: boolean; label: string; detail: string }) {
  return (
    <div className="flex items-center gap-2.5">
      {done ? (
        <CheckCircle size={14} className="text-status-success shrink-0" />
      ) : (
        <AlertCircle size={14} className="text-status-warning shrink-0" />
      )}
      <span className="text-text-primary text-xs font-medium">{label}</span>
      <span className="text-text-muted text-xs ml-auto text-right">{detail}</span>
    </div>
  );
}
