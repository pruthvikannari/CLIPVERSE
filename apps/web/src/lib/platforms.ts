/**
 * Single source of truth for publish-platform metadata.
 *
 * Labels used to be duplicated in Publishing, Social Accounts and Discover,
 * with raw Tailwind palette colours (`text-red-400`) that bypass the design
 * tokens. Everything now resolves to the status/brand tokens so the colour
 * language stays consistent across screens.
 */

export type PublishPlatform = 'youtube_shorts' | 'tiktok' | 'instagram_reels' | 'facebook_reels';

export interface PlatformMeta {
  label: string;
  /** Compact label for chips and tiles. */
  shortLabel: string;
  /** Text utility for the platform name. */
  textClass: string;
  /** Translucent tile background matching `textClass`. */
  bgClass: string;
  docsUrl: string;
  /** One line shown under the platform name on Social Accounts. */
  instructions: string;
}

export const PLATFORM_META: Record<PublishPlatform, PlatformMeta> = {
  youtube_shorts: {
    label: 'YouTube Shorts',
    shortLabel: 'YT Shorts',
    textClass: 'text-status-error',
    bgClass: 'bg-status-error/10',
    docsUrl: 'https://developers.google.com/youtube/v3',
    instructions: 'Connect your Google account to publish YouTube Shorts.',
  },
  tiktok: {
    label: 'TikTok',
    shortLabel: 'TikTok',
    textClass: 'text-brand-pink',
    bgClass: 'bg-brand-pink/10',
    docsUrl: 'https://developers.tiktok.com',
    instructions: 'Connect via the TikTok Content Posting API (TikTok for Business).',
  },
  instagram_reels: {
    label: 'Instagram Reels',
    shortLabel: 'IG Reels',
    textClass: 'text-brand-cyan',
    bgClass: 'bg-brand-cyan/10',
    docsUrl: 'https://developers.facebook.com/docs/instagram-api',
    instructions: 'Connect via the Meta Graph API with an Instagram Professional account.',
  },
  facebook_reels: {
    label: 'Facebook Reels',
    shortLabel: 'FB Reels',
    textClass: 'text-brand-blue',
    bgClass: 'bg-brand-blue/10',
    docsUrl: 'https://developers.facebook.com',
    instructions: 'Connect via the Meta Graph API with access to a Facebook Page.',
  },
};

export const PUBLISH_PLATFORMS = Object.keys(PLATFORM_META) as PublishPlatform[];

/** Title-case fallback for rows whose platform is not in the map. */
export function platformLabel(platform: string): string {
  if (platform in PLATFORM_META) return PLATFORM_META[platform as PublishPlatform].label;
  return platform.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}

/** Text colour for an arbitrary platform string, with a safe fallback. */
export function platformTextClass(platform: string): string {
  return platform in PLATFORM_META
    ? PLATFORM_META[platform as PublishPlatform].textClass
    : 'text-text-secondary';
}
