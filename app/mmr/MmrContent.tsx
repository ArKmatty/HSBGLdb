"use client";

import Link from 'next/link';
import MmrHistory from './MmrHistory';
import { useLocale, useTranslations } from '@/lib/locale';
import { ShortDate } from '@/components/Translated';
import { homeHref } from '@/lib/home';
import { MMR_RANKS } from '@/lib/mmr';
import type { MmrDay } from '@/lib/mmrHistory';

interface RegionThresholds {
  region: string;
  values: Array<number | null>;
  updatedAt: string | null;
}

export default function MmrContent({ regions, daily }: Readonly<{ regions: RegionThresholds[]; daily: MmrDay[] }>) {
  const t = useTranslations();
  const tag = useLocale() === 'it' ? 'it-IT' : 'en-US';

  return (
    <>
      <h1 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.3 }}>{t.mmrTitle}</h1>
      <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--text-secondary)' }}>{t.mmrIntro}</p>

      <div className="board">
        <table className="board-table mmr-table" aria-label={t.mmrTitle}>
          <thead>
            <tr>
              <th scope="col">{t.rank}</th>
              {regions.map(r => (
                <th key={r.region} scope="col" className="num">
                  <Link className="link-muted" href={homeHref(r.region, 1)}>{r.region}</Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MMR_RANKS.map((rank, i) => (
              <tr key={rank}>
                <th scope="row">{t.mmrTop} {rank}</th>
                {regions.map(r => <td key={r.region} className="num">{r.values[i]?.toLocaleString(tag) ?? '—'}</td>)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>{t.updated}</td>
              {regions.map(r => <td key={r.region} className="num">{r.updatedAt ? <ShortDate iso={r.updatedAt} /> : '—'}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>

      <MmrHistory daily={daily} current={regions} />

      <div className="mmr-faq">
        <h2>{t.mmrQ1}</h2>
        <p>{t.mmrA1}</p>
        <h2>{t.mmrQ2}</h2>
        <p>{t.mmrA2}</p>
        <h2>{t.mmrQ3}</h2>
        <p>{t.mmrA3}</p>
        <h2>{t.mmrQ4}</h2>
        <p>{t.mmrA4}</p>
      </div>

      <p className="article-next">
        <Link href="/">{t.seeLeaderboard}</Link>
      </p>
    </>
  );
}
