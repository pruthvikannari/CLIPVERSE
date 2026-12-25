/**
 * Chart colours and tooltip styling shared by Overview and Analytics.
 *
 * Recharts needs real colour strings, so these mirror the Tailwind tokens in
 * `tailwind.config.js`. Keep them in sync when the palette changes.
 */

export const CHART_PALETTE = ['#C6F63C', '#5B8DEF', '#22D3EE', '#F472B6'];

export const CHART_SERIES = {
  clips: '#C6F63C',
  published: '#5B8DEF',
  views: '#C6F63C',
  engagement: '#5B8DEF',
} as const;

/** Muted axis labels — matches `text-text-secondary`. */
export const CHART_AXIS = '#71717A';

export const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#101112',
  border: '1px solid #1E2022',
  borderRadius: '14px',
  fontSize: '12px',
} as const;

export const CHART_TOOLTIP_LABEL_STYLE = { color: '#A1A1AA' } as const;

export const CHART_LEGEND_STYLE = { color: '#A1A1AA', fontSize: '12px' } as const;
