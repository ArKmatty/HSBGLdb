"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useWatchlist } from "@/lib/watchlist";
import { useLocale, useTranslations } from "@/lib/locale";
import { getWatchlistStats, type WatchedStats } from "@/app/actions/player";
import Delta from "./Delta";

export default function WatchlistWidget() {
  const { watchlist, removeFromWatchlist } = useWatchlist();
  const locale = useLocale();
  const t = useTranslations();
  const [result, setResult] = useState<{ key: string; stats: WatchedStats[] | null }>({ key: "", stats: [] });
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify(watchlist);
  const request = `${attempt}:${key}`;

  useEffect(() => {
    const names = JSON.parse(key) as string[];
    if (!names.length) return;
    let cancelled = false;
    getWatchlistStats(names)
      .then(r => (r.success ? r.data ?? [] : null), () => null)
      .then(stats => { if (!cancelled) setResult({ key: `${attempt}:${key}`, stats }); });
    return () => { cancelled = true; };
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt(a => a + 1), []);

  if (watchlist.length === 0) return null;

  const loading = result.key !== request;

  return (
    <section className="panel" aria-busy={loading}>
      <h2 className="eyebrow panel-title">
        <Heart size={12} fill="var(--accent)" color="var(--accent)" aria-hidden="true" />
        {t.watchlist} ({watchlist.length})
      </h2>
      {!loading && result.stats === null && (
        <p className="panel-note">
          {t.watchFailed} <button className="btn-ghost retry-btn" onClick={retry}>{t.retry}</button>
        </p>
      )}
      <ul className="panel-list">
        {watchlist.map(name => {
          const player = result.stats?.find(p => p.name === name);
          return (
            <li key={name} className="panel-row">
              <Link prefetch={false} href={`/player/${encodeURIComponent(name)}`} className="player-link panel-name">
                {name}
              </Link>
              {player ? (
                <>
                  <span className="region-tag">{player.region}</span>
                  <span className="panel-num">{player.rating.toLocaleString(locale)}</span>
                  <Delta value={player.delta} />
                </>
              ) : (
                <span className="panel-note">{loading ? "…" : result.stats ? t.notRanked : "—"}</span>
              )}
              <button className="btn-remove icon-btn" onClick={() => removeFromWatchlist(name)} aria-label={`${t.removeWatch}: ${name}`}>
                <Heart size={14} fill="var(--accent)" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
