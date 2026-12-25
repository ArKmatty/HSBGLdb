export interface HistoryPoint {
  mmr: number;
  date: string;
  timestamp: number;
  fullDate?: string;
  isLive?: boolean;
}

export interface PlayerStats {
  peak: number;
  games: number;
  gain7d: number;
}

/**
 * Compute player stats from history data
 */
export function computeStats(history: Array<{ rating: number; created_at: string }>): PlayerStats;
export function computeStats(history: HistoryPoint[]): PlayerStats;
export function computeStats(history: Array<{ rating?: number; mmr?: number; created_at?: string; fullDate?: string; timestamp?: number }>): PlayerStats {
  let peak = 0;
  let gamesCount = 0;
  
  for (let i = 0; i < history.length; i++) {
    const rating = history[i].rating ?? history[i].mmr ?? 0;
    if (rating > peak) peak = rating;
    if (i > 0 && rating !== (history[i - 1].rating ?? history[i - 1].mmr ?? 0)) gamesCount++;
  }

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recordsLast7Days = history.filter((h) => {
    const date = h.created_at ? new Date(h.created_at) : h.fullDate ? new Date(h.fullDate) : h.timestamp ? new Date(h.timestamp) : new Date(0);
    return date >= sevenDaysAgo;
  });
  // Baseline: the rating held when the window opened, else the first one inside it
  const baseline = history[history.length - recordsLast7Days.length - 1] ?? recordsLast7Days[0];
  const last = history[history.length - 1];
  const gain7d = last ? (last.rating ?? last.mmr ?? 0) - (baseline.rating ?? baseline.mmr ?? 0) : 0;

  return { peak, games: gamesCount, gain7d };
}

/**
 * Points to draw for a time range. History only has rating changes, so the
 * rating held at the start is placed on the left edge and the last one on the right.
 */
export function pointsInRange(history: HistoryPoint[], cutoff: number, now: number): HistoryPoint[] {
  if (!history.length) return [];
  const inside = history.filter(h => h.timestamp >= cutoff);
  const before = history[history.length - inside.length - 1];
  const points = before ? [{ ...before, timestamp: cutoff }, ...inside] : inside;
  return [...points, { ...points[points.length - 1], timestamp: now }];
}

/**
 * Aggregate history data into time buckets to reduce noise
 */
export function bucketizeHistory(
  data: HistoryPoint[],
  timeRange: string,
  liveData?: { rating: number }
): HistoryPoint[] {
  const BUCKET_MS: Record<string, number> = {
    '24h': 2 * 60 * 60 * 1000,   // 2-hour buckets
    '7d': 6 * 60 * 60 * 1000,    // 6-hour buckets
    '30d': 24 * 60 * 60 * 1000,  // 1-day buckets
    'all': 72 * 60 * 60 * 1000,  // 3-day buckets
  };
  const bucketSize = BUCKET_MS[timeRange] || BUCKET_MS['all'];

  const aggregated: HistoryPoint[] = [];
  let bucketStart: number | null = null;
  let bucketPoints: HistoryPoint[] = [];

  for (const point of data) {
    if (bucketStart === null) {
      bucketStart = point.timestamp;
      bucketPoints = [point];
    } else if (point.timestamp - bucketStart < bucketSize) {
      bucketPoints.push(point);
    } else {
      const last = bucketPoints[bucketPoints.length - 1];
      aggregated.push(last);
      bucketStart = point.timestamp;
      bucketPoints = [point];
    }
  }
  
  if (bucketPoints.length > 0) {
    aggregated.push(bucketPoints[bucketPoints.length - 1]);
  }

  if (liveData && (aggregated.length === 0 || aggregated[aggregated.length - 1].mmr !== liveData.rating)) {
    aggregated.push({
      mmr: liveData.rating,
      date: 'LIVE',
      timestamp: Date.now(),
      isLive: true,
    });
  }

  // A short history fits in one bucket: keep its start so a flat line can be drawn
  if (aggregated.length === 1 && data.length > 1) aggregated.unshift(data[0]);

  // Filter out consecutive duplicate MMR values (but keep at least 2 points for graph)
  return aggregated.filter((point, i) => {
    if (i === 0) return true;
    if (aggregated.length - i === 1) return true;
    const prev = aggregated[i - 1];
    return point.mmr !== prev.mmr;
  });
}
