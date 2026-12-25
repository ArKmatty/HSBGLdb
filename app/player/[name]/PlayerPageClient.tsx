"use client";

import { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { ChevronLeft, Globe, Award } from 'lucide-react';
import Link from 'next/link';
import { getTwitchStatusForPlayer } from '@/app/actions/twitch';
import { bucketizeHistory, pointsInRange } from '@/lib/stats';
import { type TimeRange, TIME_RANGES, RANGE_MS } from '@/lib/chartUtils';
import { homeHref } from '@/lib/home';
import { useLocale, useTranslations } from '@/lib/locale';
import ScrollToTop from '@/components/ScrollToTop';
import { ChartSkeleton } from '@/components/Skeleton';

const MMRChart = dynamic(() => import('./MMRChart'), { 
  ssr: false, 
  loading: () => <ChartSkeleton /> 
});
const SocialLinksForm = dynamic(() => import('@/components/SocialLinksForm'));
const PlayerCompare = dynamic(() => import('@/components/PlayerCompare'));
const AchievementBadges = dynamic(() => import('@/components/AchievementBadges'));
const WatchlistButton = dynamic(() => import('@/components/WatchlistButton'));
const CopyButton = dynamic(() => import('@/components/CopyButton'));

interface HistoryPoint {
  mmr: number;
  date: string;
  timestamp: number;
  fullDate?: string;
  isLive?: boolean;
}

interface LiveData {
  rating: number;
  rank: number;
  region: string;
  accountid: string;
}

interface TwitchData {
  isLive: boolean;
  username: string;
  title?: string;
  viewerCount?: number;
}

interface PlayerStats {
  peak: number;
  games: number;
  gain7d: number;
}

interface InitialData {
  historyData: HistoryPoint[];
  liveData: LiveData | null;
  stats: PlayerStats;
  latestSnapshotRating: number | null;
  playerRegion: string | undefined;
}

interface PlayerPageClientProps {
  decodedName: string;
  initialData: InitialData;
  /** Server-rendered text below the chart */
  children?: React.ReactNode;
}

export default function PlayerPageClient({ decodedName, initialData, children }: PlayerPageClientProps) {
  const { historyData, liveData, stats, latestSnapshotRating, playerRegion } = initialData;
  const locale = useLocale();
  const t = useTranslations();
  const [timeRange, setTimeRange] = useState<TimeRange>('7d');
  const [currentTime] = useState(() => Date.now());
  const [twitchData, setTwitchData] = useState<TwitchData | null>(null);

  // Loaded in the browser so the cached page never shows a stale "live" badge
  useEffect(() => {
    let cancelled = false;
    getTwitchStatusForPlayer(decodedName).then(status => {
      if (!cancelled) setTwitchData(status);
    });
    return () => { cancelled = true; };
  }, [decodedName]);

  const chartData = useMemo(() => {
    const cutoff = timeRange === 'all' ? 0 : currentTime - RANGE_MS[timeRange];
    const filtered = pointsInRange(historyData, cutoff, currentTime);
    return bucketizeHistory(filtered, timeRange, liveData ?? undefined);
  }, [historyData, timeRange, liveData, currentTime]);

  // Same points the chart draws: a flat period gets a short chart and a note
  const isStable = useMemo(() => {
    const cutoff = timeRange === 'all' ? 0 : currentTime - RANGE_MS[timeRange];
    const drawn = pointsInRange(historyData, cutoff, currentTime);
    return drawn.length > 0 && drawn.every(point => point.mmr === (liveData?.rating ?? drawn[0].mmr));
  }, [historyData, timeRange, liveData, currentTime]);
  const stableNote = { '24h': t.stable24h, '7d': t.stable7d, '30d': t.stable30d, all: t.stableAll }[timeRange];
  const showChart = isStable || chartData.length > 1;

  const localeStr = locale === 'it' ? 'it-IT' : 'en-US';

  const currentRating = liveData?.rating ?? latestSnapshotRating ?? 0;
  const shownRating = liveData?.rating ?? latestSnapshotRating ?? stats.peak;
  const isNewPeak = currentRating > stats.peak && stats.peak > 0;
  const displayPeak = Math.max(stats.peak, liveData?.rating ?? 0);

  return (
    <div>
      <div className="page">

        <Link
          className="link-muted"
          href={homeHref((playerRegion || liveData?.region || 'EU').toLowerCase(), 1)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '10px 4px',
            fontSize: 13,
            fontWeight: 500,
            marginBottom: 12,
          }}
        >
          <ChevronLeft size={16} />
          {t.backToLeaderboard}
        </Link>

        {twitchData?.isLive && (
          <div style={{
            marginBottom: 24,
            padding: '14px 16px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--twitch)',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ position: 'relative' }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 8,
                  background: 'var(--bg-elevated)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="var(--twitch)">
                    <path d="M4.265 1 2 5.385v13.229h4.504V23l4.313-4.386h3.616L21.736 11.3V1H4.265zm2.382 2.308h12.698v7.269l-4.504 4.634h-4.313L7.27 19.304v-4.093H6.647V3.308zm3.656 3.23v4.053h2.156V6.538H10.303zm5.66 0v4.053h2.157V6.538h-2.157z"/>
                  </svg>
                </div>
                <span style={{
                  position: 'absolute', bottom: -2, right: -2,
                  width: 10, height: 10, borderRadius: '50%',
                  background: 'var(--red)',
                  border: '2px solid var(--bg-surface)',
                }} />
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {t.liveTwitchNow}
                </div>
                {twitchData.title && (
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {twitchData.title}
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', }}>
                  {t.viewers}
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {twitchData.viewerCount?.toLocaleString() || '0'}
                </div>
              </div>
              <a
                className="btn-twitch"
                href={`https://twitch.tv/${twitchData.username}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '10px 18px',
                  borderRadius: 8,
                  color: 'var(--purple)',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {t.watchStream}
              </a>
            </div>
          </div>
        )}

        <div className="player-card">
          <div className="player-head">
            <div className="player-id">
              <h1>{decodedName}</h1>
              <div className="player-meta">
                {liveData ? (
                  <span><Globe size={13} aria-hidden="true" /> {liveData.region} #{liveData.rank}</span>
                ) : (
                  <span>{t.bgStats}</span>
                )}
                {liveData && (
                  <span style={{ color: 'var(--green)', fontWeight: 600 }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} />
                    Live
                  </span>
                )}
                {twitchData?.username && (
                  <a href={`https://twitch.tv/${twitchData.username}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--twitch)' }}>
                    twitch.tv/{twitchData.username}
                  </a>
                )}
              </div>
            </div>

            <div className="player-score">
              <div className="player-score-label">
                {isNewPeak && <span style={{ color: 'var(--accent)', marginRight: 8 }}><Award size={12} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-1px' }} /> {t.newPeak}</span>}
                {t.currentScore}
              </div>
              <div className="player-score-value" style={{ color: liveData ? 'var(--accent)' : 'var(--text-primary)' }}>
                {shownRating ? shownRating.toLocaleString(locale) : '—'}
                <small>MMR</small>
              </div>
            </div>
          </div>

          <div className="player-actions">
            <WatchlistButton playerName={decodedName} />
            <PlayerCompare currentName={decodedName} />
            <CopyButton text={decodedName} label={t.name} />
            <SocialLinksForm playerName={decodedName} />
          </div>

          <dl className="player-stats">
            <div>
              <dt>{t.historicalPeak}</dt>
              <dd>{displayPeak ? displayPeak.toLocaleString(locale) : '—'}</dd>
            </div>
            <div>
              <dt>{t.trend7d}</dt>
              <dd style={{ color: stats.gain7d > 0 ? 'var(--green)' : stats.gain7d < 0 ? 'var(--red)' : undefined }}>
                {stats.gain7d ? `${stats.gain7d > 0 ? '+' : ''}${stats.gain7d}` : '—'}
              </dd>
            </div>
            <div>
              <dt>{t.matchesAnalyzed}</dt>
              <dd>{stats.games ? stats.games.toLocaleString(locale) : '—'}</dd>
            </div>
          </dl>
        </div>

        {stats.peak > 0 && (
          <AchievementBadges
            currentRank={liveData?.rank ?? 0}
            gamesPlayed={stats.games}
            gain7d={stats.gain7d}
          />
        )}

        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-dim)',
            borderRadius: 10,
            padding: 16,
          }}
          role="region"
          aria-label={t.history}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', }}>
              {t.history}
            </span>
            <div style={{ display: 'flex', gap: 1, padding: 2, background: 'var(--bg-base)', borderRadius: 6 }}>
              {TIME_RANGES.map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setTimeRange(key)}
                  aria-pressed={timeRange === key}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 4,
                    fontSize: 12,
                    fontWeight: 600,
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'background-color 150ms, color 150ms',
                    background: timeRange === key ? 'var(--accent)' : 'transparent',
                    color: timeRange === key ? 'var(--on-accent)' : 'var(--text-muted)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {isStable && <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--text-secondary)' }}>{stableNote}</p>}
          <div style={showChart ? { height: isStable ? 140 : 'clamp(250px, 45vw, 400px)' } : undefined} role={showChart ? 'img' : undefined} aria-label={isStable ? stableNote : t.history}>
            {showChart ? (
              <MMRChart 
                height={isStable ? '140px' : undefined}
                historyData={historyData}
                timeRange={timeRange}
                locale={localeStr}
                loadingHistory={false}
              />
            ) : (
              <div className="chart-empty">
                <strong style={{ color: 'var(--text-primary)' }}>{t.incompleteData}</strong>
                <span>{t.incompleteDataDesc}</span>
              </div>
            )}
          </div>

          <div style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden' }}>
            <table aria-label={t.history}>
              <thead>
                <tr>
                  <th scope="col">{t.date}</th>
                  <th scope="col">MMR</th>
                </tr>
              </thead>
              <tbody>
                {chartData.map((point, i) => (
                  <tr key={i}>
                    <td>{point.isLive ? 'Live' : point.date}</td>
                    <td>{point.mmr.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {children}
      </div>

      <ScrollToTop />
    </div>
  );
}
