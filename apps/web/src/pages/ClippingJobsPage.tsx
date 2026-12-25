import React, { useEffect, useRef, useState } from 'react';
import { Scissors, RefreshCw, CheckCircle, XCircle, Clock, AlertCircle, X, RotateCcw } from 'lucide-react';
import {
  PageHeader, Badge, EmptyState, LoadingRegion, SkeletonList,
} from '../components/ui';
import { db } from '../lib/db';
import type { Database } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { explainJobFailure } from '../lib/jobErrors';

type Job = Database['public']['Tables']['processing_jobs']['Row'];

function statusVariant(status: string): 'success' | 'info' | 'error' | 'warning' | 'default' {
  if (status === 'completed') return 'success';
  if (status === 'processing') return 'info';
  if (status === 'failed') return 'error';
  if (status === 'pending') return 'warning';
  return 'default';
}

export function ClippingJobsPage() {
  const { user, dataUserId } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  // Background refreshes (realtime, retry) must not flash the skeleton.
  const hasLoadedRef = useRef(false);
  const [filter, setFilter] = useState<string>('all');
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);

  useEffect(() => {
    fetchJobs();
    if (!user) return;

    // Scope the subscription to this user. A global channel would receive every
    // tenant's job changes and waste the Free plan's 2M realtime messages.
    const channel = db()
      .channel(`jobs_realtime_${dataUserId ?? user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'processing_jobs',
          filter: `owner_id=eq.${dataUserId ?? user.id}`,
        },
        () => fetchJobs(true)
      )
      .subscribe();

    return () => { db().removeChannel(channel); };
  }, [user?.id, dataUserId]);

  async function fetchJobs(background = false) {
    if (!background && !hasLoadedRef.current) setIsLoading(true);
    const { data } = await db().from('processing_jobs').select('*').order('created_at', { ascending: false }).limit(50);
    setJobs((data || []) as Job[]);
    hasLoadedRef.current = true;
    setIsLoading(false);
  }

  async function retryJob(id: string) {
    await db().from('processing_jobs').update({ status: 'pending', error_message: null, progress: 0 }).eq('id', id);
    fetchJobs();
  }

  async function cancelJob(id: string) {
    await db().from('processing_jobs').update({ status: 'cancelled' }).eq('id', id);
    fetchJobs();
  }

  const FILTERS = ['all', 'pending', 'processing', 'completed', 'failed'];
  const filtered = filter === 'all' ? jobs : jobs.filter(j => j.status === filter);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Clipping Jobs"
        subtitle="Real-time status of all processing jobs"
        action={
          <button onClick={() => fetchJobs()} className="btn-secondary py-2 px-4 text-sm">
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        {FILTERS.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-pill text-sm font-medium capitalize whitespace-nowrap transition-colors border ${
              filter === f ? 'bg-brand-accent/[0.10] border-brand-accent text-brand-accent' : 'bg-transparent border-border-strong/80 text-text-secondary hover:bg-bg-hover'
            }`}
          >
            {f}
            {!isLoading && (
              <span className="ml-1.5 opacity-70">
                ({f === 'all' ? jobs.length : jobs.filter(j => j.status === f).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {isLoading ? (
        <LoadingRegion label="Loading clipping jobs">
          <SkeletonList rows={5} media="icon" lines={2} actions />
        </LoadingRegion>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Scissors size={24} className="text-text-muted" />}
          title="No Jobs"
          description="Queue a video from the Discover page or add a Source to start automatic processing."
        />
      ) : (
        <div className="space-y-3 animate-fade-in">
          {filtered.map(job => (
            <div
              key={job.id}
              onClick={() => setSelectedJob(job)}
              className="card p-4 sm:p-5 cursor-pointer hover:border-brand-accent/35 transition-colors space-y-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-bg-elevated flex items-center justify-center shrink-0">
                  {job.status === 'completed' && <CheckCircle size={18} className="text-status-success" />}
                  {job.status === 'processing' && <RefreshCw size={18} className="text-brand-blue animate-spin" />}
                  {job.status === 'failed' && <XCircle size={18} className="text-status-error" />}
                  {job.status === 'pending' && <Clock size={18} className="text-status-warning" />}
                  {job.status === 'cancelled' && <XCircle size={18} className="text-text-muted" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-text-primary font-semibold text-sm break-words leading-snug">
                      {job.source_title || 'Untitled Job'}
                    </p>
                    <Badge variant={statusVariant(job.status)}>{job.status}</Badge>
                  </div>
                  <p className="text-text-muted text-xs mt-1 truncate">{job.source_video_url}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                <span className="px-2.5 py-1 rounded-pill bg-bg-elevated border border-border-subtle">
                  {job.clips_generated} {job.clips_generated === 1 ? 'clip' : 'clips'}
                </span>
                <span className="px-2.5 py-1 rounded-pill bg-bg-elevated border border-border-subtle">
                  {new Date(job.created_at).toLocaleDateString()}
                </span>
                <span className="px-2.5 py-1 rounded-pill bg-bg-elevated border border-border-subtle capitalize">
                  {(job as Job & { processing_mode?: string }).processing_mode || 'general'} mode
                </span>
              </div>

              {/* Progress bar */}
              {job.status === 'processing' && (
                <div>
                  <div className="h-1.5 bg-bg-elevated rounded-full overflow-hidden">
                    <div className="h-full bg-brand-accent rounded-full transition-all" style={{ width: `${job.progress}%` }} />
                  </div>
                  <p className="text-text-muted text-xs mt-1">{job.progress}% complete</p>
                </div>
              )}

              {/* Simple Error + Retry */}
              {(job.status === 'failed' || job.status === 'cancelled') && (
                <div
                  className="p-3 rounded-xl bg-status-error/10 border border-status-error/20 flex items-center justify-between gap-3"
                  onClick={e => e.stopPropagation()}
                >
                  <p className="text-status-error text-xs leading-relaxed flex items-start gap-1.5">
                    <AlertCircle size={13} className="mt-0.5 shrink-0" />
                    <span>{explainJobFailure(job.error_message, job.status)}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => void retryJob(job.id)}
                    className="btn-primary py-1.5 px-3 text-xs shrink-0"
                  >
                    <RotateCcw size={12} /> Retry
                  </button>
                </div>
              )}

              {job.status === 'pending' && (
                <div className="flex justify-end" onClick={e => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => void cancelJob(job.id)}
                    className="btn-secondary py-1.5 px-3 text-xs text-status-error"
                  >
                    <XCircle size={13} /> Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Job Details Modal */}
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
                  {selectedJob.source_title || 'Untitled Job'}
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
              <div className="py-2 border-b border-border-subtle">
                <span className="text-text-muted block mb-1">Source link</span>
                <p className="text-text-secondary break-all">{selectedJob.source_video_url}</p>
              </div>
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
                  onClick={() => {
                    void retryJob(selectedJob.id);
                    setSelectedJob(null);
                  }}
                  className="btn-primary flex-1 py-2.5 text-sm"
                >
                  <RotateCcw size={14} /> Retry job
                </button>
              )}
              <button type="button" onClick={() => setSelectedJob(null)} className="btn-secondary flex-1 py-2.5 text-sm">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
