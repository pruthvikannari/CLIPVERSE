import React, { useEffect, useState } from 'react';
import {
  Scissors, Film, Send, Clock, Compass,
  CheckCircle, AlertCircle, RefreshCw, ChevronRight, X, RotateCcw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { db } from '../lib/db';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { explainJobFailure } from '../lib/jobErrors';
import {
  StatCard, Badge, Section, LoadingRegion, Skeleton, SkeletonStatGrid, SkeletonList, SkeletonChart,
} from '../components/ui';
import { CHART_AXIS, CHART_SERIES, CHART_TOOLTIP_LABEL_STYLE, CHART_TOOLTIP_STYLE } from '../lib/chartTheme';
import {
  AreaChart, Area, BarChart, Bar, CartesianGrid, ResponsiveContainer, XAxis, YAxis, Tooltip,
} from 'recharts';

interface DayPoint {
  day: string;
  clips: number;
  published: number;
  pipeline: number;
  failed: number;
}

interface JobRow {
  id: string;
  source_title: string | null;
  source_url?: string | null;
  status: string;
  clips_generated: number;
  error_message?: string | null;
  created_at: string;
}

interface Stats {
  totalJobs: number;
  totalClips: number;
  totalPublished: number;
  pendingJobs: number;
  failedJobs: number;
  discovered: number;
  workerOnline: boolean;
  chartData: DayPoint[];
  recentJobs: JobRow[];
  failedJobList: JobRow[];
}

type TileKey = 'clips' | 'published' | 'pipeline' | 'failed';

function buildLast7Days(
  clipDates: string[],
  publishDates: string[],
  jobs: JobRow[]
): DayPoint[] {
  const days: DayPoint[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    const mondayOffset = (now.getDay() + 6) % 7;
    d.setDate(now.getDate() - mondayOffset + (6 - i));
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    days.push({
      day: label,
      clips: clipDates.filter(c => c.startsWith(key)).length,
      published: publishDates.filter(p => p.startsWith(key)).length,
      pipeline: jobs.filter(
        j => j.created_at.startsWith(key) && (j.status === 'pending' || j.status === 'processing')
      ).length,
      failed: jobs.filter(
        j => j.created_at.startsWith(key) && (j.status === 'failed' || j.status === 'cancelled')
      ).length,
    });
  }
  return days;
}

function statusVariant(status: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
  if (status === 'completed') return 'success';
  if (status === 'processing') return 'info';
  if (status === 'failed') return 'error';
  if (status === 'pending') return 'warning';
  return 'default';
}

export function OverviewPage() {
  const { user, profile, dataUserId } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTile, setSelectedTile] = useState<TileKey | null>(null);
  const [expandedTile, setExpandedTile] = useState<TileKey | null>(null);
  const [selectedJob, setSelectedJob] = useState<JobRow | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const ownerId = dataUserId ?? user?.id ?? null;

  async function fetchStats() {
    if (!ownerId) {
      setIsLoading(false);
      return;
    }
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    try {
      const [jobsRes, clipsCountRes, publishedCountRes, recentClipsRes, recentPubsRes, workerRes, discoveredRes] =
        await Promise.all([
          db()
            .from('processing_jobs')
            .select('id, source_title, source_url, status, clips_generated, error_message, created_at')
            .eq('user_id', ownerId)
            .order('created_at', { ascending: false })
            .limit(40),
          db().from('clips').select('id', { count: 'exact', head: true }).eq('user_id', ownerId),
          supabase.from('publishing_jobs').select('id', { count: 'exact', head: true }).eq('user_id', ownerId).eq('status', 'published'),
          db().from('clips').select('created_at').eq('user_id', ownerId).gte('created_at', sevenDaysAgo),
          supabase.from('publishing_jobs').select('published_at').eq('user_id', ownerId).eq('status', 'published').gte('published_at', sevenDaysAgo),
          supabase.from('worker_heartbeats').select('last_seen_at').order('last_seen_at', { ascending: false }).limit(1),
          supabase.from('discovered_videos').select('id', { count: 'exact', head: true }).eq('user_id', ownerId),
        ]);

      const jobs = (jobsRes.data || []) as JobRow[];
      const clipDates = (recentClipsRes.data || []).map(r => r.created_at as string);
      const pubDates = (recentPubsRes.data || []).map(r => (r.published_at || '') as string);
      const lastBeat = workerRes.data?.[0]?.last_seen_at as string | undefined;
      const workerOnline = Boolean(lastBeat && Date.now() - new Date(lastBeat).getTime() < 5 * 60 * 1000);

      setStats({
        totalJobs: jobs.length,
        totalClips: clipsCountRes.count || 0,
        totalPublished: publishedCountRes.count || 0,
        pendingJobs: jobs.filter(j => j.status === 'pending' || j.status === 'processing').length,
        failedJobs: jobs.filter(j => j.status === 'failed').length,
        discovered: discoveredRes.count || 0,
        workerOnline,
        chartData: buildLast7Days(clipDates, pubDates, jobs),
        recentJobs: jobs.slice(0, 5),
        failedJobList: jobs.filter(j => j.status === 'failed' || j.status === 'cancelled'),
      });
    } catch {
      setStats({
        totalJobs: 0,
        totalClips: 0,
        totalPublished: 0,
        pendingJobs: 0,
        failedJobs: 0,
        discovered: 0,
        workerOnline: false,
        chartData: buildLast7Days([], [], []),
        recentJobs: [],
        failedJobList: [],
      });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void fetchStats();
  }, [ownerId]);

  async function retryJob(jobId: string) {
    setRetryingId(jobId);
    try {
      await db()
        .from('processing_jobs')
        .update({ status: 'pending', error_message: null })
        .eq('id', jobId);
      await fetchStats();
      if (selectedJob?.id === jobId) {
        setSelectedJob(prev => (prev ? { ...prev, status: 'pending', error_message: null } : null));
      }
    } finally {
      setRetryingId(null);
    }
  }

  function handleTileTap(key: TileKey) {
    if (selectedTile === key) {
      setExpandedTile(key);
    } else {
      setSelectedTile(key);
    }
  }

  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const metaFirst = typeof meta.first_name === 'string' ? meta.first_name.trim() : '';
  const profileFirst = (profile?.display_name || '').trim().split(/\s+/)[0];
  const emailName = (profile?.email || user?.email || '').split('@')[0];
  const greetingName = metaFirst || (profileFirst && !/^guest$/i.test(profileFirst) ? profileFirst : '') || emailName;

  const roleLabel = profile?.role === 'admin' ? 'Admin · whole operation' : 'Creator · your clipping workspace';

  const tileMeta: Record<
    TileKey,
    { label: string; value: number; hint: string; dataKey: keyof DayPoint; color: string; chartTitle: string }
  > = {
    clips: {
      label: 'Clips ready',
      value: stats?.totalClips || 0,
      hint: 'Generated by the pipeline',
      dataKey: 'clips',
      color: CHART_SERIES.clips,
      chartTitle: 'Daily clips generated (last 7 days)',
    },
    published: {
      label: 'Published',
      value: stats?.totalPublished || 0,
      hint: 'Live on connected platforms',
      dataKey: 'published',
      color: CHART_SERIES.published,
      chartTitle: 'Daily posts published (last 7 days)',
    },
    pipeline: {
      label: 'In pipeline',
      value: stats?.pendingJobs || 0,
      hint: 'Queued or processing',
      dataKey: 'pipeline',
      color: CHART_SERIES.views,
      chartTitle: 'Daily jobs queued (last 7 days)',
    },
    failed: {
      label: 'Failed',
      value: stats?.failedJobs || 0,
      hint: stats?.failedJobs ? 'Tap twice to view & retry' : 'No failures',
      dataKey: 'failed',
      color: '#FF5A5F',
      chartTitle: 'Daily failed jobs (last 7 days)',
    },
  };

  return (
    <div className="px-4 md:px-8 pt-6 md:pt-9 pb-8 max-w-5xl mx-auto">
      {/* Hero */}
      <header className="mb-7">
        <h1 className="display-text text-[2.5rem] sm:text-[3rem] text-text-primary">
          Hey{greetingName ? ` ${greetingName}` : ''}
        </h1>
        <p className="text-text-secondary text-[15px] mt-2">{roleLabel}</p>
      </header>

      {isLoading ? (
        <LoadingRegion label="Loading your overview">
          <div className="space-y-5">
            <SkeletonStatGrid count={4} columns="grid-cols-2 gap-3 sm:gap-4" accentFirst />
            <div className="card p-5">
              <Skeleton rounding="full" className="h-2.5 w-28 mb-4" />
              <div className="space-y-3.5">
                {[0, 1, 2].map(row => (
                  <div key={row} className="flex items-center justify-between gap-3">
                    <Skeleton rounding="full" className="h-3 w-32" />
                    <Skeleton rounding="full" className="h-5 w-24" />
                  </div>
                ))}
              </div>
            </div>
            <div>
              <Skeleton rounding="full" className="h-3 w-28 mb-3" />
              <SkeletonChart height={180} />
            </div>
            <div>
              <Skeleton rounding="full" className="h-3 w-24 mb-3" />
              <SkeletonList rows={3} media="avatar" lines={1} />
            </div>
          </div>
        </LoadingRegion>
      ) : (
        <div className="animate-fade-in">
          {/* Interactive Metric Cards (1st tap = highlight + glow, 2nd tap = full-screen slide-up) */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-4">
            <StatCard
              label="Clips ready"
              value={stats?.totalClips || 0}
              hint="Generated by the pipeline"
              accent={selectedTile === null}
              selected={selectedTile === 'clips'}
              onClick={() => handleTileTap('clips')}
            />
            <StatCard
              label="Published"
              value={stats?.totalPublished || 0}
              hint="Live on connected platforms"
              selected={selectedTile === 'published'}
              onClick={() => handleTileTap('published')}
            />
            <StatCard
              label="In pipeline"
              value={stats?.pendingJobs || 0}
              hint="Queued or processing"
              selected={selectedTile === 'pipeline'}
              onClick={() => handleTileTap('pipeline')}
            />
            <StatCard
              label="Failed"
              value={stats?.failedJobs || 0}
              hint={stats?.failedJobs ? 'Tap twice to view & retry' : 'No failures'}
              selected={selectedTile === 'failed'}
              onClick={() => handleTileTap('failed')}
            />
          </div>

          {/* System status */}
          <section className="card p-5 mb-4">
            <h2 className="label-caps text-text-secondary mb-1">System status</h2>
            <div className="divide-y divide-border-subtle">
              <StatusRow to="/settings"
                label="Cloud automation"
                value="hourly schedule"
                tone="success"
              />
              <StatusRow to="/connections"
                label="Processing worker"
                value={stats?.workerOnline ? 'online' : 'not deployed'}
                tone={stats?.workerOnline ? 'success' : 'muted'}
              />
              <StatusRow to="/discover"
                label="Videos discovered"
                value={String(stats?.discovered || 0)}
                tone="plain"
              />
            </div>
          </section>

          {/* Chart */}
          <Section title="Clips this week" subtitle="Generated vs published — last 7 days">
            <div className="card p-4 sm:p-5">
              <ResponsiveContainer width="100%" height={210}>
                <BarChart data={stats?.chartData || []} barSize={24} margin={{ top: 22, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gClips" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_SERIES.clips} stopOpacity={0.4} />
                      <stop offset="95%" stopColor={CHART_SERIES.clips} stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gPublished" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_SERIES.published} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={CHART_SERIES.published} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="day"
                    interval={0}
                    stroke={CHART_AXIS}
                    tick={{ fontSize: 11, fill: CHART_AXIS }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    stroke={CHART_AXIS}
                    tick={{ fontSize: 11, fill: CHART_AXIS }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    width={28}
                  />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                  />
                  <Bar dataKey="clips" fill={CHART_SERIES.clips} radius={[7, 7, 0, 0]} name="Clips" />
                  <Bar dataKey="published" fill={CHART_SERIES.published} radius={[7, 7, 0, 0]} name="Published" />
                </BarChart>
              </ResponsiveContainer>
              <div className="flex items-center gap-4 mt-3">
                <span className="flex items-center gap-1.5 text-xs text-text-secondary">
                  <span className="w-2.5 h-2.5 rounded-full bg-brand-accent" /> Clips
                </span>
                <span className="flex items-center gap-1.5 text-xs text-text-secondary">
                  <span className="w-2.5 h-2.5 rounded-full bg-brand-blue" /> Published
                </span>
              </div>
            </div>
          </Section>

          {/* Recent jobs */}
          <Section
            title="Recent jobs"
            action={
              <Link to="/jobs" className="text-xs font-semibold text-brand-accent flex items-center gap-1">
                View all <ChevronRight size={14} />
              </Link>
            }
          >
            {stats?.recentJobs.length === 0 ? (
              <div className="card-dashed p-8 text-center">
                <Scissors size={26} className="text-text-muted mx-auto mb-3" />
                <p className="text-text-primary font-semibold">No jobs yet</p>
                <p className="text-text-secondary text-sm mt-1">
                  Add a source or paste a video link in Clipping Jobs.
                </p>
                <Link to="/jobs" className="btn-primary mt-4 py-2.5 px-5 text-sm inline-flex">
                  Create a job
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {stats?.recentJobs.map(job => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => setSelectedJob(job)}
                    className="card p-3.5 flex items-center gap-3 w-full text-left hover:border-brand-accent/35 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-bg-elevated border border-border-default flex items-center justify-center shrink-0">
                      {job.status === 'completed' ? <CheckCircle size={16} className="text-status-success" />
                        : job.status === 'processing' ? <RefreshCw size={16} className="text-brand-blue animate-spin" />
                        : job.status === 'failed' ? <AlertCircle size={16} className="text-status-error" />
                        : <Clock size={16} className="text-status-warning" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-text-primary text-sm font-semibold truncate">
                        {job.source_title || 'Untitled job'}
                      </p>
                      <p className="text-text-muted text-xs mt-0.5">
                        {job.clips_generated} clips · {new Date(job.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant={statusVariant(job.status)}>{job.status}</Badge>
                  </button>
                ))}
              </div>
            )}
          </Section>

          {/* Quick actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <QuickLink to="/discover" icon={<Compass size={18} />} title="Discover" text="Fresh uploads scored by AI" />
            <QuickLink to="/clips" icon={<Film size={18} />} title="Clips library" text="Review and publish" />
            <QuickLink to="/analytics" icon={<Send size={18} />} title="Analytics" text="Views and engagement" />
          </div>
        </div>
      )}

      {/* Full-Screen Slide-Up Tile Detail View */}
      {expandedTile && stats && (
        <div
          className="fixed inset-0 z-50 bg-bg-primary flex flex-col animate-fade-in overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={tileMeta[expandedTile].label}
        >
          <div className="px-5 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-4 border-b border-border-default flex items-start justify-between gap-4 bg-bg-secondary">
            <div>
              <span className="label-caps text-brand-accent">{tileMeta[expandedTile].label}</span>
              <p className="metric-value text-brand-accent mt-1">{tileMeta[expandedTile].value}</p>
              <p className="text-text-secondary text-sm mt-1">{tileMeta[expandedTile].hint}</p>
            </div>
            <button
              type="button"
              onClick={() => setExpandedTile(null)}
              className="w-10 h-10 rounded-full border border-border-strong flex items-center justify-center text-text-secondary hover:text-text-primary shrink-0"
              aria-label="Close detail view"
            >
              <X size={18} />
            </button>
          </div>

          <div className="p-5 max-w-3xl mx-auto w-full space-y-6 pb-12">
            <div className="card p-5">
              <h3 className="label-caps text-text-secondary mb-4">{tileMeta[expandedTile].chartTitle}</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stats.chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" interval={0} stroke={CHART_AXIS} tick={{ fontSize: 11, fill: CHART_AXIS }} axisLine={false} tickLine={false} />
                  <YAxis stroke={CHART_AXIS} tick={{ fontSize: 11, fill: CHART_AXIS }} axisLine={false} tickLine={false} allowDecimals={false} width={28} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} labelStyle={CHART_TOOLTIP_LABEL_STYLE} />
                  <Bar dataKey={tileMeta[expandedTile].dataKey} fill={tileMeta[expandedTile].color} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {expandedTile === 'failed' && (
              <div className="space-y-3">
                <h3 className="label-caps text-text-secondary">Failed &amp; Cancelled Jobs</h3>
                {stats.failedJobList.length === 0 ? (
                  <div className="card-dashed p-6 text-center text-text-secondary text-sm">
                    No failed jobs. Everything in your pipeline ran cleanly.
                  </div>
                ) : (
                  stats.failedJobList.map(job => (
                    <div key={job.id} className="card p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-text-primary font-semibold text-sm">{job.source_title || 'Untitled job'}</p>
                        <Badge variant="error">{job.status}</Badge>
                      </div>
                      <p className="text-text-secondary text-xs leading-relaxed">
                        {explainJobFailure(job.error_message, job.status)}
                      </p>
                      <button
                        type="button"
                        onClick={() => void retryJob(job.id)}
                        disabled={retryingId === job.id}
                        className="btn-primary py-2 px-4 text-xs"
                      >
                        <RotateCcw size={13} className={retryingId === job.id ? 'animate-spin' : undefined} />
                        {retryingId === job.id ? 'Retrying…' : 'Retry job'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Job Detail Sheet */}
      {selectedJob && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Job details"
        >
          <div className="w-full sm:max-w-md bg-bg-secondary border border-border-default rounded-t-[1.75rem] sm:rounded-3xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-bold text-text-primary break-words">
                  {selectedJob.source_title || 'Untitled job'}
                </h3>
                <p className="text-text-muted text-xs mt-1">
                  Created {new Date(selectedJob.created_at).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                className="w-9 h-9 rounded-full border border-border-strong flex items-center justify-center text-text-secondary shrink-0"
                aria-label="Close job details"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-border-subtle">
                <span className="text-text-muted">Status</span>
                <Badge variant={statusVariant(selectedJob.status)}>{selectedJob.status}</Badge>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-border-subtle">
                <span className="text-text-muted">Clips generated</span>
                <span className="text-text-primary font-semibold">{selectedJob.clips_generated}</span>
              </div>
              {selectedJob.source_url && (
                <div className="py-2 border-b border-border-subtle">
                  <span className="text-text-muted block mb-1">Source link</span>
                  <p className="text-text-secondary break-all">{selectedJob.source_url}</p>
                </div>
              )}
              {(selectedJob.status === 'failed' || selectedJob.status === 'cancelled') && (
                <div className="p-3 rounded-xl bg-status-error/10 border border-status-error/25 text-text-secondary leading-relaxed">
                  <p className="text-status-error font-semibold mb-1">Why it stopped</p>
                  <p>{explainJobFailure(selectedJob.error_message, selectedJob.status)}</p>
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-1 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]">
              {(selectedJob.status === 'failed' || selectedJob.status === 'cancelled') && (
                <button
                  type="button"
                  onClick={() => void retryJob(selectedJob.id)}
                  disabled={retryingId === selectedJob.id}
                  className="btn-primary flex-1 py-2.5 text-sm"
                >
                  <RotateCcw size={15} className={retryingId === selectedJob.id ? 'animate-spin' : undefined} />
                  {retryingId === selectedJob.id ? 'Retrying…' : 'Retry'}
                </button>
              )}
              <Link to="/jobs" onClick={() => setSelectedJob(null)} className="btn-secondary flex-1 py-2.5 text-sm text-center">
                Open Clipping Jobs
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusRow({
  to,
  label,
  value,
  tone,
}: {
  to: string;
  label: string;
  value: string;
  tone: 'success' | 'muted' | 'plain';
}) {
  const toneClass = {
    success: 'text-status-success border-status-success/30 bg-status-success/[0.08]',
    muted: 'text-text-secondary border-border-strong/70 bg-bg-elevated',
    plain: 'text-text-primary border-transparent bg-transparent',
  }[tone];

  return (
    <Link to={to} className="flex items-center justify-between gap-3 py-3.5 hover:bg-bg-elevated/50 rounded-lg px-2 -mx-2 transition-colors">
      <span className="text-text-primary text-[15px]">{label}</span>
      <span className={`px-3 py-1 rounded-pill border text-xs font-medium capitalize ${toneClass}`}>
        {value}
      </span>
      <ChevronRight size={16} className="text-text-muted shrink-0" />
    </Link>
  );
}

function QuickLink({
  to,
  icon,
  title,
  text,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <Link
      to={to}
      className="card p-4 flex items-start gap-3 hover:border-brand-accent/35 hover:bg-bg-elevated/60 transition-colors"
    >
      <span className="w-9 h-9 rounded-full bg-brand-accent/10 text-brand-accent flex items-center justify-center shrink-0">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-text-primary text-sm font-semibold">{title}</span>
        <span className="block text-text-muted text-xs mt-0.5">{text}</span>
      </span>
    </Link>
  );
}
