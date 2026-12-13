import React from 'react';
import { Play } from 'lucide-react';
import { cn } from '../ui';

/**
 * CLIPVERSE wordmark: the app icon (green squircle with a white play mark, see
 * `public/icon.svg`) followed by "CLIP" in white and "VERSE" in the accent.
 * Used in the shell header and on the auth screens.
 */
export function Logo({
  size = 'md',
  className,
  showText = true,
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showText?: boolean;
}) {
  const disc = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
  }[size];

  const glyph = { sm: 13, md: 17, lg: 22 }[size];

  const text = {
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-3xl',
  }[size];

  return (
    <div className={cn('flex items-center gap-2.5 min-w-0', className)}>
      <div
        className={cn(
          disc,
          'rounded-[28%] flex items-center justify-center shrink-0',
          'shadow-[0_6px_20px_-6px_rgba(111,230,27,0.65)]'
        )}
        style={{
          backgroundImage:
            'radial-gradient(circle at 38% 45%, #C8FF4D 0%, #6FE61B 22%, #2FA80F 55%, #044D04 100%)',
        }}
      >
        <Play size={glyph} className="text-white ml-0.5" fill="currentColor" strokeWidth={0} />
      </div>
      {showText && (
        <span
          className={cn(
            'font-display font-extrabold uppercase tracking-[-0.03em] leading-none whitespace-nowrap',
            text
          )}
        >
          <span className="text-text-primary">CLIP</span>
          <span className="text-brand-accent">VERSE</span>
        </span>
      )}
    </div>
  );
}
