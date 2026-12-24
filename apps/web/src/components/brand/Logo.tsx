import React from 'react';
import { cn } from '../ui';

/**
 * CLIPVERSE wordmark: the shared branded play artwork followed by "CLIP" in
 * white and "VERSE" in the accent. Used in the shell header and auth screens.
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
  const mark = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
  }[size];

  const text = {
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-3xl',
  }[size];

  return (
    <div className={cn('flex items-center gap-2.5 min-w-0', className)}>
      <img
        src="/logo.png"
        alt="CLIPVERSE"
        className={cn(
          mark,
          'rounded-full object-cover shrink-0',
          'shadow-[0_6px_20px_-6px_rgba(198,246,60,0.65)]'
        )}
      />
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
