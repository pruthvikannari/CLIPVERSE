import React, { useEffect, useState } from 'react';
import { Share2, Plus, Trash2, AlertCircle, ExternalLink } from 'lucide-react';
import {
  PageHeader, Section, Badge, EmptyState, LoadingRegion, SkeletonList,
} from '../components/ui';
import { PlatformIcon } from '../components/brand/PlatformIcon';
import { PLATFORM_META, PUBLISH_PLATFORMS, type PublishPlatform } from '../lib/platforms';
import { supabase, Database } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

type SocialAccount = Database['public']['Tables']['social_accounts']['Row'];

export function SocialAccountsPage() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showInfo, setShowInfo] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null);
  const { user } = useAuth();

  useEffect(() => { fetchAccounts(); }, []);

  async function fetchAccounts() {
    setIsLoading(true);
    const { data } = await supabase.from('social_accounts').select('*').order('created_at', { ascending: false });
    setAccounts((data || []) as SocialAccount[]);
    setIsLoading(false);
  }

  async function startOAuth(platform: string) {
    setConnectingPlatform(platform);
    setConnectError(null);
    try {
      const { data, error } = await supabase.functions.invoke('oauth-connect', {
        body: { platform, userId: user?.id },
      });
      if (error || data?.error || !data?.authUrl) {
        setShowInfo(platform);
        setConnectError(error?.message || data?.error || `OAuth credentials for ${platform.replace('_', ' ')} are not configured yet. Add them in Connections.`);
      } else {
        window.open(data.authUrl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setShowInfo(platform);
      setConnectError('OAuth edge function unavailable. Configure credentials in Connections first.');
    } finally {
      setConnectingPlatform(null);
    }
  }

  async function disconnectAccount(id: string) {
    if (!confirm('Disconnect this account? Existing scheduled posts will fail.')) return;
    await supabase.from('social_accounts').delete().eq('id', id);
    setAccounts(prev => prev.filter(a => a.id !== id));
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader title="Social Accounts" subtitle="Connect platforms for automated publishing" />

      {/* Platform Connect Cards */}
      <Section title="Available Platforms">
        <div className="grid grid-cols-1 gap-3 mb-6">
          {isLoading ? (
            <LoadingRegion label="Checking connected platforms">
              <SkeletonList rows={4} media="icon" lines={2} actions />
            </LoadingRegion>
          ) : PUBLISH_PLATFORMS.map(platform => {
            const info = PLATFORM_META[platform];
            const connected = accounts.filter(a => a.platform === platform);
            return (
              <div key={platform} className="card p-5 space-y-3.5">
                <div className="flex items-start gap-3.5">
                  <div className={`w-12 h-12 rounded-2xl ${info.bgClass} flex items-center justify-center shrink-0`}>
                    <PlatformIcon platform={platform} size={24} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-text-primary font-semibold text-sm whitespace-nowrap">{info.label}</p>
                      {connected.length > 0
                        ? <Badge variant="success">{connected.length} connected</Badge>
                        : <Badge variant="default">Not connected</Badge>}
                    </div>
                    <p className="text-text-muted text-xs leading-relaxed mt-1.5">{info.instructions}</p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1 border-t border-border-subtle">
                  <button
                    onClick={() => setShowInfo(showInfo === platform ? null : platform)}
                    className="btn-secondary py-2 px-3 text-xs"
                    aria-label={`${info.label} setup info`}
                  >
                    <AlertCircle size={14} /> Guide
                  </button>
                  <button
                    onClick={() => startOAuth(platform)}
                    disabled={connectingPlatform === platform}
                    className="btn-primary py-2 px-4 text-xs"
                  >
                    <Plus size={14} /> {connectingPlatform === platform ? 'Connecting…' : 'Connect'}
                  </button>
                </div>

                {/* OAuth Instructions panel */}
                {showInfo === platform && (
                  <div className="mt-3 p-3 rounded-xl bg-bg-elevated border border-border-subtle">
                    <p className="text-text-secondary text-xs leading-relaxed mb-3">{info.instructions}</p>
                    {connectError ? (
                      <div className="p-2 rounded-lg bg-status-error/10 border border-status-error/20 mb-3">
                        <p className="text-status-error text-xs">{connectError}</p>
                      </div>
                    ) : (
                      <div className="p-2 rounded-lg bg-bg-elevated border border-border-subtle mb-3">
                        <p className="text-text-secondary text-xs">
                          Connect opens the platform's consent screen. Access tokens are stored server-side,
                          never in the app bundle.
                        </p>
                      </div>
                    )}
                    <a href={info.docsUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-xs text-brand-blue hover:underline">
                      <ExternalLink size={12} /> View API Documentation
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      {/* Connected Accounts */}
      {!isLoading && accounts.length > 0 && (
        <Section title="Connected Accounts">
          <div className="space-y-3">
            {accounts.map(account => {
              const info = PLATFORM_META[account.platform as PublishPlatform];
              return (
                <div key={account.id} className="card p-4 flex items-center gap-3">
                  <div className={`w-11 h-11 rounded-2xl ${info?.bgClass || 'bg-bg-elevated'} flex items-center justify-center shrink-0`}>
                    <PlatformIcon platform={account.platform} size={22} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-text-primary font-semibold text-sm">{account.account_name}</p>
                    <p className="text-text-muted text-xs capitalize">{account.platform.replace('_', ' ')} · {account.account_id}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={account.is_active ? 'success' : 'warning'}>{account.is_active ? 'Active' : 'Expired'}</Badge>
                    <button onClick={() => disconnectAccount(account.id)} className="p-2 rounded-lg hover:bg-status-error/10 text-text-muted hover:text-status-error transition-colors">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {!isLoading && accounts.length === 0 && (
        <EmptyState
          icon={<Share2 size={24} className="text-text-muted" />}
          title="No Accounts Connected"
          description="Connect your social media accounts to enable automated publishing."
        />
      )}
    </div>
  );
}
