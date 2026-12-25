"use client";

import {
  useState, useEffect, useMemo, useCallback, memo,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronUp, ChevronDown, Crown,
} from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { translations } from "@/lib/i18n";
import { useLocale } from "@/lib/locale";
import { EmptyState } from "./EmptyState";
import { getTwitchStatusesForLeaderboard } from "@/app/actions/twitch";
import Delta from "./Delta";

interface Player {
  rank: number;
  accountid: string;
  rating: number;
  lastRating?: number;
  region?: string;
}

type SortKey = 'rank' | 'name' | 'mmr' | 'delta';

const RANK_COLORS: Record<number, string> = { 1: 'var(--gold)', 2: 'var(--silver)', 3: 'var(--bronze)' };

const SortIcon = memo(function SortIcon({
  column, sortKey, sortDir,
}: {
  column: SortKey;
  sortKey: SortKey;
  sortDir: 'asc' | 'desc';
}) {
  if (sortKey !== column) return null;
  return sortDir === 'asc'
    ? <ChevronUp size={10} style={{ marginLeft: 2, display: 'inline', verticalAlign: 'middle' }} />
    : <ChevronDown size={10} style={{ marginLeft: 2, display: 'inline', verticalAlign: 'middle' }} />;
});

// Memoized row component to prevent unnecessary re-renders when Twitch statuses update
const LeaderboardRow = memo(function LeaderboardRow({
  player,
  twitchData,
  locale,
  showRegion,
}: {
  player: Player;
  twitchData?: { isLive: boolean; twitchUsername?: string; title?: string; viewerCount?: number };
  locale: Locale;
  showRegion: boolean;
}) {
  const diff = player.lastRating == null ? null : player.rating - player.lastRating;
  const isLive = twitchData?.isLive;
  const rankColor = RANK_COLORS[player.rank];
  const isTop3 = player.rank <= 3;

  return (
    <tr
      className={`leaderboard-row${isTop3 ? ' is-top3' : ''}`}
    >
      {/* Rank */}
      <td className="rank-cell">
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {player.rank <= 3 && (
            <Crown
              size={14}
              style={{
                color: rankColor,
                flexShrink: 0,
              }}
            />
          )}
          <span style={{
            fontSize: 13,
            fontWeight: 800,
            fontVariantNumeric: 'tabular-nums',
            color: rankColor || 'var(--text-muted)',
          }}>
            #{player.rank}
          </span>
        </div>
        {showRegion && <span className="region-tag">{player.region}</span>}
      </td>

      {/* Player */}
      <td className="name-cell">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <Link
            className="player-link"
            prefetch={false}
            href={`/player/${encodeURIComponent(player.accountid)}`}
            style={{
              fontSize: 14,
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              minWidth: 0,
            }}
          >
            {player.accountid}
          </Link>
          {isLive && (
            <a
              className="live-badge"
              href={`https://twitch.tv/${twitchData!.twitchUsername}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Live
            </a>
          )}
        </div>
      </td>

      {/* MMR, with the 24h change underneath on mobile */}
      <td className="num">
        <span style={{ fontWeight: 700 }}>{player.rating.toLocaleString(locale)}</span>
        <span className="show-mobile-block"><Delta value={diff} /></span>
      </td>

      <td className="num hide-mobile">
        <Delta value={diff} />
      </td>
    </tr>
  );
});

export default function LeaderboardTable({ players, showRegion = false, twitchStatuses: initialTwitchStatuses = {} }: { players: Player[]; showRegion?: boolean; twitchStatuses?: Record<string, { isLive: boolean; twitchUsername?: string; title?: string; viewerCount?: number }> }) {
  const locale = useLocale();
  const [twitchStatuses, setTwitchStatuses] = useState(initialTwitchStatuses);
  const [sortKey, setSortKey] = useState<SortKey>('rank');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const router = useRouter();
  const t = translations[locale];

  useEffect(() => {
    const REFRESH_COOLDOWN_MS = 60_000; // 1 minute cooldown between refreshes
    let lastRefreshTime = 0;

    const handler = () => {
      if (!document.hidden) {
        const now = Date.now();
        const timeSinceLastRefresh = now - lastRefreshTime;

        // Only refresh if cooldown period has passed
        if (timeSinceLastRefresh >= REFRESH_COOLDOWN_MS) {
          router.refresh();
          lastRefreshTime = now;
        }
      }
    };

    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, [router]);

  // Fetch Twitch statuses client-side after initial render (non-blocking for FCP)
  useEffect(() => {
    let cancelled = false;
    const fetchTwitch = async () => {
      const playerIds = players.map(p => p.accountid);
      if (playerIds.length === 0) return;
      const statuses = await getTwitchStatusesForLeaderboard(playerIds);
      if (!cancelled) setTwitchStatuses(statuses);
    };
    fetchTwitch();
    return () => { cancelled = true; };
  }, [players]);

  const handleSort = useCallback((key: SortKey) => {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir(key === 'mmr' || key === 'delta' ? 'desc' : 'asc');
    }
  }, [sortKey]);

  const sorted = useMemo(() => {
    const delta = (p: Player) => (p.lastRating == null ? 0 : p.rating - p.lastRating);
    return [...players].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'rank') cmp = a.rank - b.rank;
      else if (sortKey === 'name') cmp = a.accountid.localeCompare(b.accountid);
      else if (sortKey === 'mmr') cmp = a.rating - b.rating;
      else cmp = delta(a) - delta(b);
      return sortDir === 'desc' ? -cmp : cmp;
    });
  }, [players, sortKey, sortDir]);

  if (players.length === 0) {
    return <EmptyState type="no-data" title={t.noPlayers} description={t.noData} action={{ label: t.retry, onClick: () => router.refresh() }} />;
  }

  const columns: { key: SortKey; label: string; className?: string }[] = [
    { key: 'rank', label: t.rank },
    { key: 'name', label: t.player },
    { key: 'mmr', label: t.mmr, className: 'num' },
    { key: 'delta', label: 'Δ 24h', className: 'num hide-mobile' },
  ];

  return (
    <div className="board">
      <table className="board-table" aria-label={t.ranking}>
        <thead>
          <tr>
            {columns.map(({ key, label, className }) => (
              <th key={key} className={className} aria-sort={sortKey === key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                <button className="sort-btn" onClick={() => handleSort(key)} title={`${t.sortBy} ${label}`}>
                  {label}<SortIcon column={key} sortKey={sortKey} sortDir={sortDir} />
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((player) => (
            <LeaderboardRow
              key={`${player.region}-${player.accountid}-${player.rank}`}
              player={player}
              twitchData={twitchStatuses[player.accountid.toLowerCase()]}
              locale={locale}
              showRegion={showRegion}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
