"use client";

import Link from 'next/link';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { useTranslations } from '@/lib/locale';
import Delta from './Delta';

interface Mover {
  accountid: string;
  diff: number;
  rating: number;
  region: string;
}

function MoverList({ title, players, up, showRegion }: { title: string; players: Mover[]; up: boolean; showRegion: boolean }) {
  if (players.length === 0) return null;
  const Icon = up ? TrendingUp : TrendingDown;

  return (
    <section className="panel">
      <h2 className="eyebrow panel-title">
        <Icon size={12} color={up ? 'var(--green)' : 'var(--red)'} aria-hidden="true" />
        {title}
      </h2>
      <ol className="panel-list">
        {players.map(p => (
          <li key={`${p.region}-${p.accountid}`} className="panel-row">
            <Link prefetch={false} href={`/player/${encodeURIComponent(p.accountid)}`} className="player-link panel-name">
              {p.accountid}
            </Link>
            {showRegion && <span className="region-tag">{p.region}</span>}
            <Delta value={p.diff} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Gainers and fallers side by side; renders nothing when there is no change to show. */
export default function TopMoversWidget({ players, fallers, showRegion = false }: { players: Mover[]; fallers: Mover[]; showRegion?: boolean }) {
  const t = useTranslations();
  return (
    <>
      <MoverList title={t.topMovers} players={players} up showRegion={showRegion} />
      <MoverList title={t.biggestDrops} players={fallers} up={false} showRegion={showRegion} />
    </>
  );
}
