export type TimeRange = '24h' | '7d' | '30d';

export const TIME_RANGES: { key: TimeRange; label: string }[] = [
  { key: '24h', label: '24h' },
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
];

export const RANGE_MS: Record<TimeRange, number> = {
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
};

export function formatXAxisDate(timestamp: number, range: TimeRange, locale: string): string {
  const d = new Date(timestamp);
  if (range === '24h') {
    return d.toLocaleTimeString(locale === 'it' ? 'it-IT' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  }
  if (range === '7d') {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const relative = (days: number) => {
      const word = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day');
      return word[0].toUpperCase() + word.slice(1);
    };
    if (d.toDateString() === today.toDateString()) return relative(0);
    if (d.toDateString() === yesterday.toDateString()) return relative(-1);
    return d.toLocaleDateString(locale === 'it' ? 'it-IT' : 'en-US', { weekday: 'short' });
  }
  return d.toLocaleDateString(locale === 'it' ? 'it-IT' : 'en-US', { month: 'short', day: 'numeric' });
}

/** One tick per label, so a day with several points is named once. */
export function uniqueTicks(timestamps: number[], format: (ts: number) => string): number[] {
  const seen = new Set<string>();
  return timestamps.filter(ts => {
    const label = format(ts);
    if (seen.has(label)) return false;
    seen.add(label);
    return true;
  });
}

export function formatTooltipDate(timestamp: number, locale: string): string {
  return new Date(timestamp).toLocaleString(locale === 'it' ? 'it-IT' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const MMR_STEPS = [50, 100, 250, 500, 1000, 2500, 5000];

/** Round Y axis ticks that enclose every rating, at most six of them. */
export function mmrTicks(values: number[]): number[] {
  if (!values.length) return [];
  // The margin keeps the line off the edges of the chart
  const min = Math.min(...values) - 10;
  const max = Math.max(...values) + 10;
  const step = MMR_STEPS.find(s => (max - min) / s <= 4) ?? MMR_STEPS[MMR_STEPS.length - 1];
  const first = Math.floor(min / step) * step;
  const count = Math.ceil(max / step) - first / step + 1;
  return Array.from({ length: count }, (_, i) => first + i * step);
}
