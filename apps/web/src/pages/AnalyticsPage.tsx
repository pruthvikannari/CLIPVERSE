import React, { useEffect, useState } from 'react';
import { BarChart2, Eye, Heart, Share, AlertCircle, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  PageHeader, StatCard, Section, EmptyState, LoadingRegion,
  Skeleton, SkeletonStatGrid, SkeletonChart,
} from '../components/ui';
import { PlatformIcon } from '../components/brand/PlatformIcon';
import {
  CHART_AXIS, CHART_LEGEND_STYLE, CHART_PALETTE, CHART_SERIES,
  CHART_TOOLTIP_LABEL_STYLE, CHART_TOOLTIP_STYLE,
} from '../lib/chartTheme';
import {
  BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';

interface PlatformStat {
  name: string;
  clips: number;
  views: number;
  engagement: number;
}

interface DayMetric {
  day: string;
  views: number;
  engagement: number;
}

const PLATFORM_LABELS: Record<string, string> = {
  youtube_shorts: 'YT Shorts',
  tiktok: 'TikTok',
  instagram_reels: 'IG Reels',
  facebook_reels: 'FB Reels',
};


type AnalyticsTileKey = 'views' | 'published' | 'engagement' | 'shares';

export function AnalyticsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [totalViews, setTotalViews] = useState(0);
  const [totalLikes, setTotalLikes] = useState(0);
  const [totalShares, setTotalShares] = useState(0);
  const [totalPublished, setTotalPublished] = useState(0);
  const [platformStats, setPlatformStats] = useState<PlatformStat[]>([]);
  const [weeklyData, setWeeklyData] = useState<DayMetric[]>([]);
  const [selectedTile, setSelectedTile] = useState<AnalyticsTileKey | null>(null);
  const [expandedTile, setExpandedTile] = useState<AnalyticsTileKey | null>(null);

  function handleTileTap(key: AnalyticsTileKey) {
    if (selectedTile === key) {
      setExpandedTile(key);
    } else {
      setSelectedTile(key);
    }
  }

  useEffect(() => {
    async function loadAnalytics() {
      setIsLoading(true);
      try {
        const [analyticsRes, pubRes] = await Promise.all([
          supabase.from('clip_analytics').select('platform, views, likes, comments, shares, recorded_at'),
          supabase.from('publishing_jobs').select('id, platform, status').eq('status', 'published'),
        ]);

        const rows = analyticsRes.data || [];
        const pubs = pubRes.data || [];
        setTotalPublished(pubs.length);

        let viewsSum = 0;
        let likesSum = 0;
        let sharesSum = 0;
        const byPlatform: Record<string, PlatformStat> = {
          youtube_shorts: { name: 'YT Shorts', clips: 0, views: 0, engagement: 0 },
          tiktok: { name: 'TikTok', clips: 0, views: 0, engagement: 0 },
          instagram_reels: { name: 'IG Reels', clips: 0, views: 0, engagement: 0 },
          facebook_reels: { name: 'FB Reels', clips: 0, views: 0, engagement: 0 },
        };

        for (const p of pubs) {
          if (byPlatform[p.platform]) byPlatform[p.platform].clips += 1;
        }

        for (const r of rows) {
          const v = Number(r.views || 0);
          const l = Number(r.likes || 0);
          const c = Number(r.comments || 0);
          const s = Number(r.shares || 0);
          viewsSum += v;
          likesSum += l;
          sharesSum += s;
          if (byPlatform[r.platform]) {
            byPlatform[r.platform].views += v;
            byPlatform[r.platform].engagement += l + c + s;
          }
        }

        const pList = Object.values(byPlatform).map(item => ({
          ...item,
          engagement: item.views > 0 ? Number(((item.engagement / item.views) * 100).toFixed(1)) : 0,
        }));

        // Build last 7 days real series
        const daily: DayMetric[] = [];
        const now = new Date();
        for (let i = 6; i >= 0; i--) {
          const d = new Date(now);
          const mondayOffset = (now.getDay() + 6) % 7;
          d.setDate(now.getDate() - mondayOffset + (6 - i));
          const key = d.toISOString().slice(0, 10);
          const dayRows = rows.filter(r => String(r.recorded_at || '').startsWith(key));
          daily.push({
            day: d.toLocaleDateString('en-US', { weekday: 'short' }),
            views: dayRows.reduce((acc, r) => acc + Number(r.views || 0), 0),
            engagement: dayRows.reduce((acc, r) => acc + Number(r.likes || 0) + Number(r.shares || 0), 0),
          });
        }

        setTotalViews(viewsSum);
        setTotalLikes(likesSum);
        setTotalShares(sharesSum);
        setPlatformStats(pList);
        setWeeklyData(daily);
      } catch {
        setPlatformStats(Object.values(PLATFORM_LABELS).map(name => ({ name, clips: 0, views: 0, engagement: 0 })));
      } finally {
        setIsLoading(false);
      }
    }
    loadAnalytics();
  }, []);

  const avgEngagement = totalViews > 0 ? ((totalLikes + totalShares) / totalViews * 100).toFixed(1) : '0.0';
  const shareRate = totalViews > 0 ? (totalShares / totalViews * 100).toFixed(1) : '0.0';
  const pieData = platformStats.filter(p => p.clips > 0).map((p, idx) => ({
    name: p.name,
    value: p.clips,
    color: CHART_PALETTE[idx % CHART_PALETTE.length],
  }));

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader title="Analytics" subtitle="Real performance data synced from connected platforms" />

      {isLoading ? (
        <LoadingRegion label="Loading analytics">
          <SkeletonStatGrid count={4} />
          <div className="mt-6 space-y-6">
            <div>
              <Skeleton rounding="full" className="h-3 w-44 mb-3" />
              <SkeletonChart height={180} />
            </div>
            <div>
              <Skeleton rounding="full" className="h-3 w-32 mb-3" />
              <div className="card p-4 space-y-4">
                {[0, 1, 2, 3].map(row => (
                  <div key={row} className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <Skeleton rounding="full" className="h-3 w-24" />
                      <Skeleton rounding="full" className="h-2.5 w-20" />
                    </div>
                    <Skeleton rounding="full" className="h-2 w-full" />
                  </div>
                ))}
              </div>
            </div>
            <div>
              <Skeleton rounding="full" className="h-3 w-40 mb-3" />
              <SkeletonChart height={200} bars={5} />
            </div>
          </div>
        </LoadingRegion>
      ) : (
        <div className="animate-fade-in">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <StatCard
              label="Total Views"
              value={totalViews.toLocaleString()}
              icon={<Eye size={16} />}
              color="purple"
              accent={selectedTile === null}
              selected={selectedTile === 'views'}
              onClick={() => handleTileTap('views')}
            />
            <StatCard
              label="Published Clips"
              value={totalPublished}
              icon={<BarChart2 size={16} />}
              color="blue"
              selected={selectedTile === 'published'}
              onClick={() => handleTileTap('published')}
            />
            <StatCard
              label="Engagement Rate"
              value={`${avgEngagement}%`}
              icon={<Heart size={16} />}
              color="orange"
              selected={selectedTile === 'engagement'}
              onClick={() => handleTileTap('engagement')}
            />
            <StatCard
              label="Share Rate"
              value={`${shareRate}%`}
              icon={<Share size={16} />}
              color="green"
              selected={selectedTile === 'shares'}
              onClick={() => handleTileTap('shares')}
            />
          </div>

          {totalViews === 0 && totalPublished === 0 && (
            <div className="p-3 rounded-xl bg-status-info/10 border border-status-info/20 mb-5 flex items-start gap-2">
              <AlertCircle size={15} className="text-status-info shrink-0 mt-0.5" />
              <p className="text-status-info text-xs">
                No published clip metrics recorded yet. Real analytics populate automatically once clips are published to connected social accounts.
              </p>
            </div>
          )}

          {/* Weekly Views Chart */}
          <Section title="Weekly Views & Engagement" subtitle="Last 7 days">
            <div className="card p-4 sm:p-5">
              <ResponsiveContainer width="100%" height={190}>
                <BarChart data={weeklyData} barSize={12} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" interval={0} stroke={CHART_AXIS} tick={{ fontSize: 11, fill: CHART_AXIS }} axisLine={false} tickLine={false} />
                  <YAxis stroke={CHART_AXIS} tick={{ fontSize: 11, fill: CHART_AXIS }} axisLine={false} tickLine={false} allowDecimals={false} width={28} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} labelStyle={CHART_TOOLTIP_LABEL_STYLE} />
                  <Bar dataKey="views" fill={CHART_SERIES.views} radius={[4, 4, 0, 0]} name="Views" />
                  <Bar dataKey="engagement" fill={CHART_SERIES.engagement} radius={[4, 4, 0, 0]} name="Engagement" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>

          {/* Platform Breakdown (Bigger & More Detailed) */}
          <Section title="Platform Breakdown" subtitle="Clips, reach & engagement by network">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {platformStats.map(platform => {
                const maxViews = Math.max(1, ...platformStats.map(p => p.views));
                const pct = (platform.views / maxViews) * 100;
                const keyMap: Record<string, string> = {
                  'YT Shorts': 'youtube_shorts',
                  'TikTok': 'tiktok',
                  'IG Reels': 'instagram_reels',
                  'FB Reels': 'facebook_reels',
                };
                return (
                  <div key={platform.name} className="card p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-bg-elevated flex items-center justify-center shrink-0">
                          <PlatformIcon platform={keyMap[platform.name] || 'youtube_shorts'} size={18} />
                        </div>
                        <span className="text-text-primary font-semibold text-sm">{platform.name}</span>
                      </div>
                      <span className="text-status-success text-xs font-semibold">{platform.engagement}% eng.</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-text-secondary">
                      <span>{platform.clips} {platform.clips === 1 ? 'clip' : 'clips'} published</span>
                      <span className="text-text-primary font-semibold">{platform.views.toLocaleString()} views</span>
                    </div>
                    <div className="h-2 bg-bg-elevated rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-brand rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>

          {/* Distribution Pie */}
          <Section title="Published Distribution">
            {pieData.length === 0 ? (
              <EmptyState
                icon={<BarChart2 size={24} className="text-text-muted" />}
                title="No Published Distribution Yet"
                description="Once clips are published across platforms, their breakdown appears here."
              />
            ) : (
              <div className="card p-4">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={4} dataKey="value">
                      {pieData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                    <Legend iconType="circle" iconSize={8}
                      formatter={(value) => <span style={CHART_LEGEND_STYLE}>{value}</span>} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} labelStyle={CHART_TOOLTIP_LABEL_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Section>
        </div>
      )}

      {/* Full-Screen Slide-Up Tile Detail View */}
      {expandedTile && (
        <div
          className="fixed inset-0 z-50 bg-bg-primary flex flex-col animate-fade-in overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Analytics detail"
        >
          <div className="px-5 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-4 border-b border-border-default flex items-start justify-between gap-4 bg-bg-secondary">
            <div>
              <span className="label-caps text-brand-accent">
                {expandedTile === 'views' && 'Total Views'}
                {expandedTile === 'published' && 'Published Clips'}
                {expandedTile === 'engagement' && 'Engagement Rate'}
                {expandedTile === 'shares' && 'Share Rate'}
              </span>
              <p className="metric-value text-brand-accent mt-1">
                {expandedTile === 'views' && totalViews.toLocaleString()}
                {expandedTile === 'published' && totalPublished}
                {expandedTile === 'engagement' && `${avgEngagement}%`}
                {expandedTile === 'shares' && `${shareRate}%`}
              </p>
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

          <div className="p-5 max-w-3xl mx-auto w-full space-y-5 pb-12">
            <div className="card p-5">
              <h3 className="label-caps text-text-secondary mb-4">Last 7 Days</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={weeklyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" interval={0} stroke={CHART_AXIS} tick={{ fontSize: 11, fill: CHART_AXIS }} axisLine={false} tickLine={false} />
                  <YAxis stroke={CHART_AXIS} tick={{ fontSize: 11, fill: CHART_AXIS }} axisLine={false} tickLine={false} allowDecimals={false} width={28} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} labelStyle={CHART_TOOLTIP_LABEL_STYLE} />
                  <Bar dataKey={expandedTile === 'engagement' ? 'engagement' : 'views'} fill={CHART_SERIES.views} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
