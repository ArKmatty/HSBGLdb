import type { Metadata } from 'next';
import { getSiteBaseUrl, REGION_CODES } from '@/lib/home';
import { getCurrentPlayers } from '@/lib/snapshots';
import { mmrThresholds } from '@/lib/mmr';
import { getMmrDaily } from '@/lib/mmrHistory';
import JsonLd, { breadcrumbs } from '@/components/JsonLd';
import MmrContent from './MmrContent';

// ISR: 2 hours, as often as the sync writes. A database failure keeps the last good page
export const revalidate = 7200;

const TITLE = 'Battlegrounds MMR for Top 500, 100 and 10 by Season';

const loadRegions = () => Promise.all(
  REGION_CODES.map(async region => ({ region, ...mmrThresholds(await getCurrentPlayers(region)) })),
);

export async function generateMetadata(): Promise<Metadata> {
  const url = `${getSiteBaseUrl()}/mmr`;
  const last = (await loadRegions())
    .flatMap(r => (r.values.at(-1) ? [`${r.region} ${r.values.at(-1)!.toLocaleString('en-US')}`] : []))
    .join(', ');
  const description = `Hearthstone Battlegrounds MMR needed for top 1, 10, 100 and 500${last ? `. Top 500 today: ${last}.` : ' in every region.'} Past seasons included.`;
  const images = [`${getSiteBaseUrl()}/api/og?title=${encodeURIComponent('MMR for Top 500')}`];

  return {
    title: { absolute: `${TITLE} | HSBGLdb` },
    description,
    alternates: { canonical: url },
    openGraph: { title: TITLE, description, url, type: 'website', siteName: 'Hearthstone Battlegrounds Leaderboard', images },
    twitter: { card: 'summary_large_image', title: TITLE, description, images },
  };
}

export default async function MmrPage() {
  const baseUrl = getSiteBaseUrl();

  return (
    <div className="page article">
      <JsonLd data={breadcrumbs([
        { name: 'Leaderboard', url: baseUrl },
        { name: 'MMR for top 500', url: `${baseUrl}/mmr` },
      ])} />
      <MmrContent regions={await loadRegions()} daily={await getMmrDaily()} />
    </div>
  );
}
