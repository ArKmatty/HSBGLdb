'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from '@/lib/locale';

interface PlayerSummaryProps {
  name: string;
  region: string;
  rank: number | null; // null once out of the top 500
  rating: number | null;
  peak: number;
  nearby: Array<{ accountId: string; rank: number; rating: number }>;
  others: Array<{ region: string; rank: number; rating: number }>;
}

export default function PlayerSummary({ name, region, rank, rating, peak, nearby, others }: Readonly<PlayerSummaryProps>) {
  const t = useTranslations();
  const locale = useLocale() === 'it' ? 'it-IT' : 'en-US';
  const fill = (text: string, values: Record<string, string | number>) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]));

  return (
    <section style={{ marginTop: 24, fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
      <p style={{ margin: '0 0 12px' }}>
        {rank && rating
          ? fill(t.summaryRanked, { name, rank, region, mmr: rating.toLocaleString(locale) })
          : fill(t.summaryFormer, { name, region })}
        {peak > 0 && ` ${fill(t.summaryPeak, { peak: peak.toLocaleString(locale) })}`}
      </p>
      {others.map(o => (
        <p key={o.region} style={{ margin: '0 0 12px' }}>
          {fill(t.summaryElsewhere, { name, rank: o.rank, region: o.region, mmr: o.rating.toLocaleString(locale) })}
        </p>
      ))}
      {nearby.length > 0 && (
        <>
          <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 8px' }}>{t.nearby}</h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {nearby.map(p => (
              <li key={p.accountId}>
                #{p.rank}{' '}
                {/* No prefetch: each one would render another player page */}
                <Link prefetch={false} className="player-link" href={`/player/${encodeURIComponent(p.accountId)}`}>{p.accountId}</Link>
                {' '}· {p.rating.toLocaleString(locale)} MMR
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
