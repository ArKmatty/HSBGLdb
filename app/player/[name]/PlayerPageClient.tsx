"use client";

import { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { ChevronLeft, TrendingUp, Trophy, Activity, Swords, Globe, Award } from 'lucide-react';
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
}

export default function PlayerPageClient({ decodedName, initialData }: PlayerPageClientProps) {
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

  const localeStr = locale === 'it' ? 'it-IT' : 'en-US';

  const currentRating = liveData?.rating ?? latestSnapshotRating ?? 0;
  const isNewPeak = currentRating > stats.peak && stats.peak > 0;
  const displayPeak = Math.max(stats.peak, liveData?.rating ?? 0);

  return (
    <main style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>

      <div style={{
        position: 'fixed',
        top: 56,
        left: 0,
        right: 0,
        height: 1,
        background: 'linear-gradient(90deg, transparent, var(--accent), transparent)',
        zIndex: 49,
      }} />

      <div style={{ maxWidth: 880, margin: '0 auto', padding: '20px 20px 64px' }}>

        <Link
          href={homeHref((playerRegion || liveData?.region || 'EU').toLowerCase(), 1)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '10px 4px',
            fontSize: 13,
            fontWeight: 500,
            color: 'var(--text-muted)',
            marginBottom: 24,
            transition: 'color 150ms',
          }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--text-primary)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
        >
          <ChevronLeft size={16} />
          {t.backToLeaderboard}
        </Link>

        {twitchData?.isLive && (
          <div style={{
            marginBottom: 24,
            padding: '14px 16px',
            background: 'var(--bg-surface)',
            border: '1px solid rgba(145,70,255,0.2)',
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
                  background: 'rgba(145,70,255,0.15)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="#9146FF">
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
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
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
                <div style={{ fontSize: 9, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {t.viewers}
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {twitchData.viewerCount?.toLocaleString() || '0'}
                </div>
              </div>
              <a
                href={`https://twitch.tv/${twitchData.username}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '10px 18px',
                  borderRadius: 8,
                  background: 'rgba(167,139,250,0.15)',
                  color: 'var(--purple)',
                  fontSize: 13,
                  fontWeight: 600,
                  transition: 'background 150ms',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(167,139,250,0.25)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'rgba(167,139,250,0.15)')}
              >
                {t.watchStream}
              </a>
            </div>
          </div>
        )}

        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          gap: 20,
          marginBottom: 28,
          paddingBottom: 28,
          borderBottom: '1px solid var(--border-dim)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0, flex: 1 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 10,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-dim)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
            }}>
              <TrendingUp size={22} color="var(--accent)" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                <h1 style={{
                  fontSize: 'clamp(22px, 5vw, 36px)',
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  color: 'var(--text-primary)',
                  margin: 0,
                  lineHeight: 1.1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {decodedName}
                </h1>
                <CopyButton text={decodedName} label="Name" />
                {liveData && (
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    padding: '3px 10px',
                    borderRadius: 6,
                    background: 'rgba(52,211,153,0.1)',
                    border: '1px solid rgba(52,211,153,0.2)',
                    fontSize: 10,
                    fontWeight: 700,
                    color: 'var(--green)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    flexShrink: 0,
                  }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} />
                    Live
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                  {t.bgStats}
                </span>
                {liveData && (
                  <>
                    <span style={{ color: 'var(--border-dim)' }}>·</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-secondary)', fontWeight: 500 }}>
                      <Globe size={11} /> {liveData.region} #{liveData.rank}
                    </span>
                  </>
                )}
                {twitchData?.username && (
                  <>
                    <span style={{ color: 'var(--border-dim)' }}>·</span>
                    <a
                      href={`https://twitch.tv/${twitchData.username}`}
                      target="_blank"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#9146FF', fontWeight: 500 }}
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M4.265 1 2 5.385v13.229h4.504V23l4.313-4.386h3.616L21.736 11.3V1H4.265zm2.382 2.308h12.698v7.269l-4.504 4.634h-4.313L7.27 19.304v-4.093H6.647V3.308zm3.656 3.23v4.053h2.156V6.538H10.303zm5.66 0v4.053h2.157V6.538h-2.157z"/>
                      </svg>
                      {twitchData.username}
                    </a>
                  </>
                )}
                <span style={{ color: 'var(--border-dim)' }}>·</span>
                <WatchlistButton playerName={decodedName} />
                <span style={{ color: 'var(--border-dim)' }}>·</span>
                <SocialLinksForm playerName={decodedName} />
                <span style={{ color: 'var(--border-dim)' }}>·</span>
                <PlayerCompare currentName={decodedName} />
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            {isNewPeak && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginBottom: 4, fontSize: 10, fontWeight: 600, color: 'var(--accent)' }}>
                <Award size={10} /> {t.newPeak}
              </div>
            )}
            <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
              {t.currentScore}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
              <span style={{
                fontSize: 'clamp(28px, 6vw, 40px)',
                fontWeight: 800,
                letterSpacing: '-0.03em',
                fontVariantNumeric: 'tabular-nums',
                color: liveData ? 'var(--accent)' : 'var(--text-muted)',
                transition: 'color 300ms',
              }}>
                {(liveData?.rating ?? latestSnapshotRating ?? stats.peak ?? 0).toLocaleString()}
              </span>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-muted)' }}>MMR</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 28 }}>
          {[
            { title: t.historicalPeak, value: displayPeak || '-', icon: <Trophy size={20} />, color: 'var(--accent)' },
            { title: t.trend7d, value: `${stats.gain7d > 0 ? '+' : ''}${stats.gain7d}`, icon: <Activity size={20} />, color: stats.gain7d >= 0 ? 'var(--green)' : 'var(--red)' },
            { title: t.matchesAnalyzed, value: stats.games, icon: <Swords size={20} />, color: 'var(--purple)' },
          ].map(item => (
            <div
              key={item.title}
              style={{
                padding: '14px 16px',
                background: 'var(--gradient-card)',
                border: '1px solid var(--border-dim)',
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                boxShadow: 'var(--shadow-sm)',
                transition: 'box-shadow 150ms, transform 150ms',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.boxShadow = 'var(--shadow-md)';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <div style={{
                width: 36, height: 36, borderRadius: 8,
                background: `${item.color}10`,
                border: `1px solid ${item.color}20`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: item.color,
                flexShrink: 0,
              }}>
                {item.icon}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>
                  {item.title}
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {typeof item.value === 'number' ? item.value.toLocaleString() : item.value}
                </div>
              </div>
            </div>
          ))}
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
          aria-label="MMR history chart showing player rating changes over time"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
              MMR History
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
                    transition: 'all 150ms',
                    background: timeRange === key ? 'var(--accent)' : 'transparent',
                    color: timeRange === key ? 'var(--bg-base)' : 'var(--text-muted)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ height: 'clamp(250px, 45vw, 400px)' }} role="img" aria-label={`Line chart showing MMR progression`}>
            {chartData.length > 1 ? (
              <MMRChart 
                historyData={historyData}
                timeRange={timeRange}
                locale={localeStr}
                loadingHistory={false}
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12, color: 'var(--text-muted)' }}>
                <Activity size={32} color="var(--text-muted)" opacity={0.4} />
                <span style={{ fontSize: 12, fontWeight: 600 }}>{t.incompleteData}</span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', maxWidth: 280 }}>
                  {t.incompleteDataDesc}
                </span>
              </div>
            )}
          </div>

          <div style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden' }}>
            <table aria-label="MMR history data table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">MMR Rating</th>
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
      </div>

      <ScrollToTop />
    </main>
  );
}
