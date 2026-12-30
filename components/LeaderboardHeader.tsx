"use client";

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { useTranslations } from '@/lib/locale';
import { homeHref, REGION_CODES } from '@/lib/home';

const formatAge = (s: number) => {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
};

interface Props {
  slug: string;
  page: number;
  from: number;
  to: number;
  total: number;
  updatedAt: number | null;
  syncedAt: number | null;
}

/** Region selector plus one line of real figures: "EU · 1–100 of 500 · updated 40m". */
export default function LeaderboardHeader({ slug, page, from, to, total, updatedAt, syncedAt }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [now, setNow] = useState<number | null>(null); // null on the server, so hydration matches

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const interval = setInterval(tick, 10_000);
    return () => clearInterval(interval);
  }, []);

  const age = (time: number | null) => (now && time ? formatAge(Math.max(0, Math.floor((now - time) / 1000))) : '—');
  const regions = [...REGION_CODES.map(r => ({ slug: r.toLowerCase(), label: r as string })), { slug: 'all', label: t.allRegions }];

  return (
    <header style={{ marginBottom: 16 }}>
      <h1 style={{ margin: '0 0 12px', fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.3 }}>
        {t.boardTitle}
        {/* "/" keeps the generic heading: it answers the generic search */}
        {!(slug === 'eu' && page === 1) && ` — ${t[`region_${slug as 'eu' | 'us' | 'ap' | 'cn' | 'all'}`]}`}
        {page > 1 && ` — ${t.page} ${page}`}
      </h1>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <nav aria-label={t.region} className="region-tabs">
          {regions.map(r => (
            <Link key={r.slug} className="nav-tab" href={homeHref(r.slug, 1)} aria-current={r.slug === slug ? 'page' : undefined}>
              {r.label}
            </Link>
          ))}
        </nav>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
          <span title={`${t.synced}: ${age(syncedAt)}`} style={{ fontVariantNumeric: 'tabular-nums' }}>
            {slug === 'all' ? t.allRegions : slug.toUpperCase()} · {from}–{to} {t.of} {total} · {t.updated} {age(updatedAt)}
          </span>
          <button className="btn-ghost icon-btn" onClick={() => startRefresh(() => router.refresh())} disabled={refreshing} aria-label={t.refresh} title={t.refresh}>
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>
    </header>
  );
}
