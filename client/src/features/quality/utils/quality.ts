import type { ModeMetrics, QualityPeriod, SearchMode } from '@/api';

export const PERIODS: QualityPeriod[] = [7, 30, 90];

export const MODE_LABELS: Record<SearchMode, string> = {
  vector: 'Vector',
  text: 'Full-text',
  hybrid: 'Hybrid',
};

export const METRIC_ROWS: {
  key: keyof ModeMetrics;
  label: (k: number) => string;
  description: (k: number) => string;
}[] = [
  { key: 'hitAt1', label: () => 'Hit@1', description: () => 'right section ranked first' },
  { key: 'hitAt3', label: () => 'Hit@3', description: () => 'right section in the top 3' },
  {
    key: 'hitAtK',
    label: (k) => `Hit@${k}`,
    description: (k) => `right section among the ${k} passages answers see`,
  },
  { key: 'mrr', label: () => 'MRR', description: () => 'mean reciprocal rank, 1.0 is perfect' },
];

const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 0 });
const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

export function formatPercent(value: number) {
  return percent.format(value);
}

export function formatMetric(key: keyof ModeMetrics, value: number) {
  return key === 'mrr' ? value.toFixed(2) : formatPercent(value);
}

export function formatSeconds(ms: number | null) {
  if (ms === null) {
    return '—';
  }

  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function shortDate(isoDay: string) {
  return dayFormat.format(new Date(`${isoDay}T00:00:00`));
}
