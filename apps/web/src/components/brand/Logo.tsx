import React from 'react';
import { cn } from '../ui';

/**
 * CLIPVERSE wordmark: the lime circular play badge followed by "CLIP" in white
 * and "VERSE" in the accent. Used in the shell header and on the auth screens.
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
          'rounded-full bg-brand-accent flex items-center justify-center shrink-0',
          'shadow-[0_6px_20px_-6px_rgba(198,246,60,0.65)]'
        )}
      >
        <svg
          viewBox="0 0 48 48"
          aria-hidden="true"
          className="w-[62%] h-[62%]"
          fill="none"
        >
          <path
            d="M18.5 14.5 L33.5 24 L18.5 33.5 Z"
            fill="#0A0B05"
            stroke="#0A0B05"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        </svg>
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
