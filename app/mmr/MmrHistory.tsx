"use client";

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useLocale, useTranslations } from '@/lib/locale';
import { ChartSkeleton } from '@/components/Skeleton';
import { MMR_RANKS } from '@/lib/mmr';
import type { MmrDay } from '@/lib/mmrHistory';
import pastSeasons from '@/lib/mmrSeasons.json';

const MmrSeasonChart = dynamic(() => import('./MmrSeasonChart'), { ssr: false, loading: () => <ChartSkeleton /> });

const SEASONS: Record<string, Record<string, number[]>> = pastSeasons;

interface Props {
  daily: MmrDay[];
  current: Array<{ region: string; values: Array<number | null> }>;
}

/** Thresholds over the running season, and at the end of each past one. */
export default function MmrHistory({ daily, current }: Readonly<Props>) {
  const t = useTranslations();
  const tag = useLocale() === 'it' ? 'it-IT' : 'en-US';
  const [region, setRegion] = useState('EU');
  const [rank, setRank] = useState(MMR_RANKS.length - 1);

  const season = Math.max(0, ...daily.map(d => d.season));
  const points = daily
    .filter(d => d.region === region && d.season === season)
    .map(d => ({ day: d.day, mmr: d.ratings[rank] }))
    .reverse();
  const now = current.find(r => r.region === region)?.values;
  const rows: Array<[string, Array<number | null>]> = Object.entries(SEASONS[region] ?? {})
    .filter(([s]) => Number(s) !== season)
    .sort(([a], [b]) => Number(b) - Number(a));
  if (season && now) rows.unshift([`${season} (${t.mmrOngoing})`, now]);

  return (
    <section className="mmr-history">
      <h2>{t.mmrHistoryTitle}</h2>
      <div className="mmr-controls">
        <div className="region-tabs" role="group" aria-label={t.region}>
          {current.map(r => (
            <button key={r.region} type="button" className="nav-tab" aria-pressed={r.region === region} onClick={() => setRegion(r.region)}>{r.region}</button>
          ))}
        </div>
      </div>

      {season > 0 && (
        <>
          <h3>{t.mmrThisSeason.replace('{season}', String(season))}</h3>
          <div className="mmr-controls">
            <div className="region-tabs" role="group" aria-label={t.mmrPosition}>
              {MMR_RANKS.map((r, i) => (
                <button key={r} type="button" className="nav-tab" aria-pressed={i === rank} onClick={() => setRank(i)}>{t.mmrTop} {r}</button>
              ))}
            </div>
          </div>
          {points.length > 1
            ? <MmrSeasonChart points={points} locale={tag} />
            : <p className="chart-empty">{t.notEnoughChart}</p>}
        </>
      )}

      <div className="board mmr-seasons">
        <table className="board-table mmr-table mmr-seasons-table" aria-label={t.mmrHistoryTitle}>
          <thead>
            <tr>
              <th scope="col">{t.mmrSeason}</th>
              {MMR_RANKS.map(r => <th key={r} scope="col" className="num">{t.mmrTop} {r}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, values]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {MMR_RANKS.map((r, i) => <td key={r} className="num">{values[i]?.toLocaleString(tag) ?? '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
