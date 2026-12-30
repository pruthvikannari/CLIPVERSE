import React, { useEffect, useState } from 'react';
import { CheckCircle, Link2, ChevronRight, CalendarClock, Bug, Smartphone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, Section, Toggle, SkeletonToggleRows } from '../components/ui';
import { AccountPanel } from '../components/AccountPanel';
import { AppUpdatesPanel } from '../components/AppUpdatesPanel';
import { LegalPrivacyPanel } from '../components/legal/LegalPrivacyPanel';
import { PlatformIcon } from '../components/brand/PlatformIcon';
import { PLATFORM_META, PUBLISH_PLATFORMS, type PublishPlatform } from '../lib/platforms';
import {
  getShakeEnabled,
  setShakeEnabled,
  getShakeSensitivity,
  setShakeSensitivity,
  isShakeSupported,
  requestMotionPermission,
  type ShakeSensitivity,
} from '../lib/shakeDetector';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

type ScheduleFrequency = 'hourly' | 'every_6h' | 'daily' | 'manual';

interface PlatformSchedule {
  enabled: boolean;
  frequency: ScheduleFrequency;
}

const SCHEDULE_STORAGE_KEY = 'clipverse.platform_schedules';

function loadPlatformSchedules(): Record<PublishPlatform, PlatformSchedule> {
  const defaults: Record<PublishPlatform, PlatformSchedule> = {
    youtube_shorts: { enabled: true, frequency: 'daily' },
    tiktok: { enabled: true, frequency: 'daily' },
    instagram_reels: { enabled: false, frequency: 'daily' },
    facebook_reels: { enabled: false, frequency: 'manual' },
  };
  try {
    const raw = localStorage.getItem(SCHEDULE_STORAGE_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

interface UserSettingsState {
  push_enabled: boolean;
  notify_clip_generated: boolean;
  notify_clip_published: boolean;
  notify_viral_alerts: boolean;
  notify_failures: boolean;
  notify_daily_summary: boolean;
  auto_publish: boolean;
  quality_threshold: number;
}

const DEFAULT_SETTINGS: UserSettingsState = {
  push_enabled: true,
  notify_clip_generated: true,
  notify_clip_published: true,
  notify_viral_alerts: true,
  notify_failures: true,
  notify_daily_summary: false,
  auto_publish: false,
  quality_threshold: 7.0,
};

export function SettingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<UserSettingsState>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);
  const [schedules, setSchedules] = useState<Record<PublishPlatform, PlatformSchedule>>(loadPlatformSchedules);
  const [shakeOn, setShakeOn] = useState(getShakeEnabled);
  const [shakeSens, setShakeSens] = useState<ShakeSensitivity>(getShakeSensitivity);

  function updatePlatformSchedule(platform: PublishPlatform, patch: Partial<PlatformSchedule>) {
    setSchedules(prev => {
      const next = { ...prev, [platform]: { ...prev[platform], ...patch } };
      try {
        localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  }

  async function toggleShake(next: boolean) {
    if (next) {
      await requestMotionPermission();
    }
    setShakeEnabled(next);
    setShakeOn(next);
  }

  function changeSensitivity(next: ShakeSensitivity) {
    setShakeSensitivity(next);
    setShakeSens(next);
  }

  useEffect(() => {
    let active = true;
    if (!user) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const currentUser = user;

    async function loadSettings() {
      const { data } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', currentUser.id)
        .single();
      if (!active) return;
      if (data) {
        setSettings({
          push_enabled: Boolean(data.push_enabled),
          notify_clip_generated: Boolean(data.notify_clip_generated),
          notify_clip_published: Boolean(data.notify_clip_published),
          notify_viral_alerts: Boolean(data.notify_viral_alerts),
          notify_failures: Boolean(data.notify_failures),
          notify_daily_summary: Boolean(data.notify_daily_summary),
          auto_publish: Boolean(data.auto_publish),
          quality_threshold: Number(data.quality_threshold ?? 7.0),
        });
      }
      setIsLoading(false);
    }

    loadSettings();
    return () => { active = false; };
  }, [user]);

  async function updateSetting<K extends keyof UserSettingsState>(key: K, value: UserSettingsState[K]) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    if (!user) return;
    await supabase.from('user_settings').upsert(
      { user_id: user.id, ...next, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  }

  function ToggleRow({
    label,
    description,
    value,
    onChange,
  }: {
    label: string;
    description?: string;
    value: boolean;
    onChange: (v: boolean) => void;
  }) {
    return (
      <div className="flex items-center justify-between py-3 border-b border-border-default last:border-0">
        <div className="min-w-0">
          <p className="text-text-primary text-sm font-medium">{label}</p>
          {description && <p className="text-text-muted text-xs mt-0.5">{description}</p>}
        </div>
        <Toggle checked={value} onChange={onChange} label={label} />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Settings"
        subtitle="Account, notifications and app updates"
        action={savedNotice ? (
          <span className="flex items-center gap-1.5 text-xs text-status-success font-medium">
            <CheckCircle size={14} /> Saved
          </span>
        ) : undefined}
      />

      <AccountPanel />

      {/* Quick Link to Connections */}
      <Section title="API & Backend">
        <button
          type="button"
          onClick={() => navigate('/connections')}
          className="card p-4 w-full flex items-center justify-between hover:border-brand-accent/40 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-accent/10 flex items-center justify-center">
              <Link2 size={18} className="text-brand-accent-soft" />
            </div>
            <div>
              <p className="text-text-primary text-sm font-semibold">API &amp; Database Connection Manager</p>
              <p className="text-text-muted text-xs">Manage Supabase, Free AI &amp; Social API keys</p>
            </div>
          </div>
          <ChevronRight size={18} className="text-text-muted" />
        </button>
      </Section>

      {/* Notifications */}
      <Section title="Notifications">
        {isLoading ? <SkeletonToggleRows rows={6} /> : (
        <div className="card px-4">
          <ToggleRow label="Push Notifications" description="Android push alerts for clips and publishing" value={settings.push_enabled} onChange={v => updateSetting('push_enabled', v)} />
          <ToggleRow label="Clip Generated" description="Alert when a new clip is ready" value={settings.notify_clip_generated} onChange={v => updateSetting('notify_clip_generated', v)} />
          <ToggleRow label="Clip Published" description="Alert when a clip is successfully published" value={settings.notify_clip_published} onChange={v => updateSetting('notify_clip_published', v)} />
          <ToggleRow label="Viral Alerts" description="Notify when a clip hits milestone views" value={settings.notify_viral_alerts} onChange={v => updateSetting('notify_viral_alerts', v)} />
          <ToggleRow label="Failure Alerts" description="Alert on processing or publishing errors" value={settings.notify_failures} onChange={v => updateSetting('notify_failures', v)} />
          <ToggleRow label="Daily Summary" description="Daily digest of automation activity" value={settings.notify_daily_summary} onChange={v => updateSetting('notify_daily_summary', v)} />
        </div>
        )}
      </Section>

      {/* Automation */}
      <Section title="Automation">
        {isLoading ? <SkeletonToggleRows rows={2} /> : (
        <div className="card px-4">
          <ToggleRow label="Auto-Publish" description="Automatically publish clips without manual review" value={settings.auto_publish} onChange={v => updateSetting('auto_publish', v)} />
          <div className="py-3 border-b border-border-default last:border-0">
            <div className="flex items-center justify-between mb-2">
              <div>
                <p className="text-text-primary text-sm font-medium">Quality Threshold</p>
                <p className="text-text-muted text-xs">Minimum hook score to auto-publish ({settings.quality_threshold.toFixed(1)}+)</p>
              </div>
              <span className="text-brand-accent-soft font-bold">{settings.quality_threshold.toFixed(1)}</span>
            </div>
            <input type="range" min={5.0} max={10.0} step={0.5} value={settings.quality_threshold}
              aria-label="Quality threshold"
              onChange={e => updateSetting('quality_threshold', parseFloat(e.target.value))}
              className="w-full accent-brand-accent" />
          </div>
        </div>
        )}
      </Section>

      {/* Platform Clipping Schedules */}
      <Section title="Platform Clipping Schedules" subtitle="Customize auto-clipping & publishing cadence per platform">
        <div className="card p-4 divide-y divide-border-default">
          {PUBLISH_PLATFORMS.map(platform => {
            const meta = PLATFORM_META[platform];
            const sched = schedules[platform];
            return (
              <div key={platform} className="py-3 first:pt-1 last:pb-1 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-8 h-8 rounded-lg ${meta.bgClass} flex items-center justify-center shrink-0`}>
                      <PlatformIcon platform={platform} size={16} />
                    </div>
                    <span className="text-text-primary text-sm font-medium whitespace-nowrap">{meta.label}</span>
                  </div>
                  <Toggle
                    checked={sched.enabled}
                    onChange={v => updatePlatformSchedule(platform, { enabled: v })}
                    label={`Enable ${meta.label} schedule`}
                  />
                </div>
                {sched.enabled && (
                  <div className="flex items-center justify-between gap-3 pl-10">
                    <span className="text-xs text-text-muted flex items-center gap-1.5">
                      <CalendarClock size={13} /> Frequency
                    </span>
                    <select
                      value={sched.frequency}
                      onChange={e => updatePlatformSchedule(platform, { frequency: e.target.value as ScheduleFrequency })}
                      className="input-field py-1.5 px-3 text-xs w-auto"
                    >
                      <option value="hourly">Every hour</option>
                      <option value="every_6h">Every 6 hours</option>
                      <option value="daily">Once daily</option>
                      <option value="manual">Manual only</option>
                    </select>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      {/* Legal & Privacy center */}
      <LegalPrivacyPanel
        pushEnabled={settings.push_enabled}
        onPushChange={v => void updateSetting('push_enabled', v)}
      />

      {/* Help & Problem Reporting */}
      <Section title="Help & Support">
        <div className="card p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-text-primary text-sm font-medium flex items-center gap-2">
                <Smartphone size={15} className="text-brand-accent shrink-0" />
                Shake to Report a Problem
              </p>
              <p className="text-text-muted text-xs mt-0.5">
                Shake your phone anytime to report a problem.
                {!isShakeSupported() && ' (Motion sensor unavailable on this device — use the button below.)'}
              </p>
            </div>
            <Toggle
              checked={shakeOn}
              onChange={v => void toggleShake(v)}
              label="Shake phone to report a problem"
            />
          </div>

          {shakeOn && isShakeSupported() && (
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-border-subtle">
              <span className="text-xs text-text-secondary">Shake sensitivity</span>
              <div className="flex gap-1.5">
                {(['low', 'medium', 'high'] as const).map(level => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => changeSensitivity(level)}
                    className={`px-3 py-1 rounded-pill text-xs font-medium capitalize border transition-colors ${
                      shakeSens === level
                        ? 'bg-brand-accent/15 border-brand-accent text-brand-accent'
                        : 'bg-bg-elevated border-border-default text-text-muted'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-border-default">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('clipverse:open-report-modal'))}
              className="btn-secondary w-full py-2.5 text-sm"
            >
              <Bug size={16} />
              Report a Problem
            </button>
          </div>
        </div>
      </Section>

      <AppUpdatesPanel />
    </div>
  );
}
