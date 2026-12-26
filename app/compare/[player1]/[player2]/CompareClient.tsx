"use client";
import { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, CartesianGrid } from 'recharts';
import { ChevronLeft, Trophy, Activity, Swords, AlertCircle, Loader2, GitCompare } from 'lucide-react';
import Link from 'next/link';
import { getPlayerHistory, lookupPlayer } from '@/app/actions/player';
import { detectLocaleClient, translations } from '@/lib/i18n';
import { computeStats, bucketizeHistory, pointsInRange } from '@/lib/stats';
import { type TimeRange, TIME_RANGES, RANGE_MS } from '@/lib/chartUtils';
import ScrollToTop from '@/components/ScrollToTop';
import { ChartSkeleton } from '@/components/Skeleton';

interface HistoryPoint {
  mmr: number;
  date: string;
  timestamp: number;
  fullDate?: string;
}

interface PlayerData {
  name: string;
  history: HistoryPoint[];
  stats: { peak: number; games: number; gain7d: number };
  loading: boolean;
  error: string | null;
}

const COLORS = ['var(--accent)', 'var(--purple)'];

export default function ComparePage() {
  const { player1, player2 } = useParams();
  const router = useRouter();
  const [locale] = useState(() => detectLocaleClient());
  const t = translations[locale];
  const [timeRange, setTimeRange] = useState<TimeRange>('7d');
  const [now] = useState(() => Date.now());
  const [players, setPlayers] = useState<[PlayerData, PlayerData]>([
    { name: decodeURIComponent(player1 as string), history: [], stats: { peak: 0, games: 0, gain7d: 0 }, loading: true, error: null },
    { name: decodeURIComponent(player2 as string), history: [], stats: { peak: 0, games: 0, gain7d: 0 }, loading: true, error: null },
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        router.push('/');
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [router]);

  const fetchPlayer = useCallback(async (index: 0 | 1) => {
    const name = index === 0 ? decodeURIComponent(player1 as string) : decodeURIComponent(player2 as string);
    setPlayers(prev => prev.map((p, i) => i === index ? { ...p, loading: true, error: null } : p) as [PlayerData, PlayerData]);
    try {
      const found = await lookupPlayer(name);
      if (!found.success) throw new Error(found.error);
      if (!found.player) {
        setPlayers(prev => prev.map((p, i) => i === index ? { ...p, loading: false, error: 'unknown' } : p) as [PlayerData, PlayerData]);
        return;
      }

      // History is stored under the exact spelling
      const { name: storedName, region } = found.player;
      const result = await getPlayerHistory(storedName, region);
      if (!result.success) throw new Error('History unavailable');
      const formatted = result.history.map((h: { rating: number; created_at: string }) => ({
          mmr: h.rating,
          date: new Date(h.created_at).toLocaleTimeString(locale === 'it' ? 'it-IT' : 'en-US', { hour: '2-digit', minute: '2-digit' }),
          timestamp: new Date(h.created_at).getTime(),
          fullDate: h.created_at,
        }));
      const stats = computeStats(formatted);
      setPlayers(prev => prev.map((p, i) => i === index ? { ...p, name: storedName, history: formatted, stats, loading: false } : p) as [PlayerData, PlayerData]);
    } catch {
      setPlayers(prev => prev.map((p, i) => i === index ? { ...p, loading: false, error: 'network' } : p) as [PlayerData, PlayerData]);
    }
  }, [player1, player2, locale]);

  useEffect(() => {
    void (async () => {
      await Promise.all([fetchPlayer(0), fetchPlayer(1)]);
    })();
  }, [fetchPlayer]);

  const chartData = useMemo(() => {
    const cutoff = now - RANGE_MS[timeRange];
    const p1Raw = pointsInRange(players[0].history, cutoff, now);
    const p2Raw = pointsInRange(players[1].history, cutoff, now);

    const p1 = bucketizeHistory(p1Raw, timeRange);
    const p2 = bucketizeHistory(p2Raw, timeRange);

    // Merge all unique timestamps from both bucketed players
    const allTimestamps = new Set([...p1.map(h => h.timestamp), ...p2.map(h => h.timestamp)]);
    const sorted = Array.from(allTimestamps).sort((a, b) => a - b);

    return sorted.map(ts => {
      const p1Point = p1.find(h => h.timestamp === ts);
      const p2Point = p2.find(h => h.timestamp === ts);
      return {
        timestamp: ts,
        [players[0].name]: p1Point?.mmr ?? null,
        [players[1].name]: p2Point?.mmr ?? null,
      };
    }).filter((point, i, arr) => {
      if (i === 0) return true;
      if (arr.length - i === 1) return true; // Keep last point
      const prev = arr[i - 1];
      return point[players[0].name] !== prev[players[0].name] || point[players[1].name] !== prev[players[1].name];
    });
  }, [players, timeRange, now]);

  const isLoading = players[0].loading || players[1].loading;
  const unknown = players.filter(p => p.error === 'unknown');
  const hasError = players[0].error || players[1].error;

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>

      <div style={{ maxWidth: 'var(--page-width)', margin: '0 auto', padding: '20px 20px 64px' }}>
        <Link
          className="link-muted"
          href={`/player/${encodeURIComponent(players[0].name)}`}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            padding: '10px 4px', fontSize: 13, fontWeight: 500, marginBottom: 24,
          }}
        >
          <ChevronLeft size={16} />
          {t.backToLeaderboard}
        </Link>

        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28,
          paddingBottom: 28, borderBottom: '1px solid var(--border-dim)', flexWrap: 'wrap',
        }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--accent-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
            <GitCompare size={20} />
          </div>
          <div>
            <h1 style={{ fontSize: 'clamp(18px, 4vw, 28px)', fontWeight: 600, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.03em' }}>
              {players[0].name} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>vs</span> {players[1].name}
            </h1>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0' }}>{t.comparisonSub}</p>
          </div>
        </div>

        {hasError && (
          <div style={{
            marginBottom: 24, padding: '12px 16px', background: 'var(--bg-surface)',
            border: '1px solid var(--red)', borderRadius: 8,
            display: 'flex', alignItems: 'center', gap: 8, color: 'var(--red)', fontSize: 13, fontWeight: 500,
          }}>
            <AlertCircle size={16} />
            {unknown.length ? unknown.map(p => `${t.notFound}: ${p.name}`).join(' · ') : t.networkError}
          </div>
        )}

        {/* Stats comparison */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 28 }}>
          {players.map((p, idx) => (
            <div key={p.name} style={{
              padding: 16, background: 'var(--bg-surface)', border: `1px solid ${COLORS[idx]}`,
              borderRadius: 8,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS[idx] }} />
                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{p.name}</span>
              </div>
              {p.loading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 12 }}>
                  <Loader2 size={14} className="animate-spin" /> {t.loading}...
                </div>
              ) : p.error ? (
                <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))', gap: 8 }}>
                  {[
                    { label: t.peak, value: p.stats.peak, icon: <Trophy size={14} /> },
                    { label: t.trend7d, value: `${p.stats.gain7d > 0 ? '+' : ''}${p.stats.gain7d}`, icon: <Activity size={14} /> },
                    { label: t.games, value: p.stats.games, icon: <Swords size={14} /> },
                  ].map(s => (
                    <div key={s.label}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 2 }}>
                        {s.label}
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                        {typeof s.value === 'number' ? s.value.toLocaleString() : s.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Chart */}
        <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-dim)', borderRadius: 10, padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 12 }}>
              {players.map((p, idx) => (
                <div key={p.name} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: COLORS[idx] }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS[idx] }} />
                  {p.name}
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 1, padding: 2, background: 'var(--bg-base)', borderRadius: 6 }}>
              {TIME_RANGES.map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setTimeRange(key)}
                  style={{
                    padding: '8px 14px', borderRadius: 4, fontSize: 12, fontWeight: 600,
                    border: 'none', cursor: 'pointer', transition: 'background-color 150ms, color 150ms',
                    background: timeRange === key ? 'var(--accent)' : 'transparent',
                    color: timeRange === key ? 'var(--on-accent)' : 'var(--text-muted)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ height: 'clamp(250px, 45vw, 400px)', minWidth: 0 }}>
            {isLoading ? (
              <ChartSkeleton />
            ) : chartData.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-dim)" />
                  <XAxis
                    dataKey="timestamp" type="number" scale="time"
                    domain={['dataMin', 'dataMax']} stroke="var(--text-muted)"
                    fontSize={11} tickLine={false} axisLine={false} dy={10} fontWeight={500}
                    tickFormatter={(ts: number) => new Date(ts).toLocaleDateString(locale === 'it' ? 'it-IT' : 'en-US', { month: 'short', day: 'numeric' })}
                  />
                  <YAxis
                    domain={['dataMin - 150', 'dataMax + 150']}
                    stroke="var(--text-muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    dx={-8}
                    fontWeight={500}
                    tickFormatter={(val: number) => val.toLocaleString()}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-mid)',
                      borderRadius: 8, padding: '10px 14px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                    }}
                    cursor={{ stroke: 'var(--accent)', strokeWidth: 1, strokeDasharray: '4 4' }}
                    labelFormatter={(label: unknown) => new Date(label as number).toLocaleString(locale === 'it' ? 'it-IT' : 'en-US', {
                      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                    })}
                  />
                  {players.map((p, idx) => (
                    <Area
                      key={p.name}
                      type="linear"
                      dataKey={p.name}
                      stroke={COLORS[idx]}
                      strokeWidth={2}
                      fillOpacity={0.1}
                      fill={COLORS[idx]}
                      isAnimationActive={false}
                      connectNulls
                      dot={false}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12, color: 'var(--text-muted)' }}>
                <Activity size={32} color="var(--text-muted)" opacity={0.4} />
                <span style={{ fontSize: 12, fontWeight: 600 }}>{t.notEnoughCompare}</span>
              </div>
            )}
          </div>
        </div>
      </div>
      <ScrollToTop />
    </div>
  );
}
