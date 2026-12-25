import React from 'react';
import { cn } from './cn';

/**
 * Loading placeholders.
 *
 * The design system replaces spinners with layout-shaped skeletons that fade
 * in and out with a soft lime glow (see `.skeleton` in `index.css`). Every
 * skeleton is decorative: the surrounding `LoadingRegion` announces the state
 * to screen readers once, and `prefers-reduced-motion` freezes the glow.
 */

type Rounding = 'sm' | 'md' | 'lg' | 'xl' | 'card' | 'full';

const ROUNDING: Record<Rounding, string> = {
  sm: 'rounded-sm',
  md: 'rounded-lg',
  lg: 'rounded-xl',
  xl: 'rounded-2xl',
  card: 'rounded-card',
  full: 'rounded-full',
};

interface SkeletonProps {
  className?: string;
  rounding?: Rounding;
  style?: React.CSSProperties;
}

export function Skeleton({ className, rounding = 'md', style }: SkeletonProps) {
  return <div aria-hidden="true" className={cn('skeleton', ROUNDING[rounding], className)} style={style} />;
}

interface SkeletonTextProps {
  lines?: number;
  className?: string;
  lineClassName?: string;
}

export function SkeletonText({ lines = 2, className, lineClassName }: SkeletonTextProps) {
  return (
    <div aria-hidden="true" className={cn('space-y-2', className)}>
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton
          key={index}
          rounding="full"
          className={cn('h-2.5', lines > 1 && index === lines - 1 ? 'w-3/5' : 'w-full', lineClassName)}
        />
      ))}
    </div>
  );
}

/** Mirrors `StatCard`: caps label, big number, one-line hint. */
export function SkeletonStatCard({ accent = false }: { accent?: boolean }) {
  return (
    <div className={cn('p-4 sm:p-5 flex flex-col gap-3', accent ? 'card-accent' : 'card')}>
      <div className="flex items-start justify-between gap-2">
        <Skeleton rounding="full" className="h-2.5 w-20" />
        <Skeleton rounding="full" className="h-4 w-4" />
      </div>
      <div className="mt-auto space-y-2.5">
        <Skeleton rounding="lg" className="h-8 w-16" />
        <Skeleton rounding="full" className="h-2.5 w-24" />
      </div>
    </div>
  );
}

interface SkeletonStatGridProps {
  count?: number;
  /** Stat cards use 2 columns on phones by default. */
  columns?: string;
  accentFirst?: boolean;
  className?: string;
}

export function SkeletonStatGrid({
  count = 4,
  columns = 'grid-cols-2 sm:grid-cols-4',
  accentFirst = false,
  className,
}: SkeletonStatGridProps) {
  return (
    <div className={cn('grid gap-3', columns, className)}>
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonStatCard key={index} accent={accentFirst && index === 0} />
      ))}
    </div>
  );
}

interface SkeletonListProps {
  rows?: number;
  /** Shape of the leading square: avatar, clip thumbnail, small icon or none. */
  media?: 'avatar' | 'thumb' | 'icon' | 'none';
  /** Number of body lines under the title. */
  lines?: number;
  /** Renders two pill placeholders under the body copy. */
  actions?: boolean;
  className?: string;
}

export function SkeletonList({
  rows = 4,
  media = 'icon',
  lines = 2,
  actions = false,
  className,
}: SkeletonListProps) {
  return (
    <div className={cn('space-y-3', className)}>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="card p-4 flex items-start gap-3">
          {media !== 'none' && (
            <Skeleton
              rounding={media === 'avatar' ? 'full' : 'lg'}
              className={cn('shrink-0', media === 'thumb' ? 'w-16 h-24' : 'w-10 h-10')}
            />
          )}
          <div className="flex-1 min-w-0 space-y-2.5 pt-0.5">
            <div className="flex items-center gap-2">
              <Skeleton rounding="full" className="h-3 w-1/3" />
              <Skeleton rounding="full" className="h-4 w-14" />
            </div>
            <SkeletonText lines={lines} />
            {actions && (
              <div className="flex gap-2 pt-1">
                <Skeleton rounding="full" className="h-6 w-16" />
                <Skeleton rounding="full" className="h-6 w-20" />
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Mirrors a `card px-4` block of label/description/toggle rows. */
export function SkeletonToggleRows({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('card px-4', className)}>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex items-center justify-between gap-4 py-3 border-b border-border-default last:border-0"
        >
          <div className="space-y-2 min-w-0">
            <Skeleton rounding="full" className="h-3 w-32" />
            <Skeleton rounding="full" className="h-2.5 w-48 max-w-full" />
          </div>
          <Skeleton rounding="full" className="h-6 w-11 shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** Chart-shaped placeholder: a bar silhouette plus legend chips. */
export function SkeletonChart({ height = 180, bars = 7 }: { height?: number; bars?: number }) {
  const heights = [42, 66, 48, 80, 58, 92, 70, 54, 76];
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-end gap-2" style={{ height }} aria-hidden="true">
        {Array.from({ length: bars }).map((_, index) => (
          <Skeleton
            key={index}
            rounding="lg"
            className="flex-1"
            style={{ height: `${heights[index % heights.length]}%` }}
          />
        ))}
      </div>
      <div className="flex items-center gap-4 mt-3">
        <Skeleton rounding="full" className="h-2.5 w-16" />
        <Skeleton rounding="full" className="h-2.5 w-20" />
      </div>
    </div>
  );
}

/** Generic card block used for status panels and form sections. */
export function SkeletonCard({ lines = 2, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('card p-4 space-y-3', className)}>
      <div className="flex items-center gap-3">
        <Skeleton rounding="lg" className="h-9 w-9 shrink-0" />
        <Skeleton rounding="full" className="h-3 w-40 max-w-full" />
      </div>
      <SkeletonText lines={lines} />
    </div>
  );
}

interface LoadingRegionProps {
  /** Announced once to screen readers, e.g. "Loading clipping jobs". */
  label?: string;
  className?: string;
  children: React.ReactNode;
}

export function LoadingRegion({ label = 'Loading', className, children }: LoadingRegionProps) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
