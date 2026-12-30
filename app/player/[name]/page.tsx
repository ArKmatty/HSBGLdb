import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getSiteBaseUrl, homeHref, safeDecode } from '@/lib/home';
import { findPlayer, getNearbyPlayers } from '@/lib/blizzard';
import { getPlayerHistory } from '@/lib/playerHistory';
import { computeStats } from '@/lib/stats';
import JsonLd, { breadcrumbs } from '@/components/JsonLd';
import PlayerSummary from '@/components/PlayerSummary';
import PlayerPageClient from './PlayerPageClient';

// ISR: 2 hours, as often as the sync writes. Crawlers visit ~2,000 of these: keep regenerations rare
export const revalidate = 7200;

// Return an empty array to enable runtime ISR for all player paths
export function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ name: string }>;
};

/** Both the metadata and the page need this; the queries behind it are cached */
async function loadPlayer(name: string) {
  const player = await findPlayer(name);
  if (!player) return null;
  const history = await getPlayerHistory(player.accountid, player.region);
  const stats = computeStats(history);
  const rating = player.live?.rating ?? history.at(-1)?.rating ?? null;
  return { ...player, history, stats, rating, peak: Math.max(stats.peak, rating ?? 0) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const player = await loadPlayer(safeDecode((await params).name));
  if (!player) return {};

  const { accountid: name, live, region, rating, peak, history } = player;
  const mmr = rating?.toLocaleString('en-US');
  const title = live
    ? `${name} — #${live.rank} ${region} Battlegrounds, ${mmr} MMR`
    : `${name} — Battlegrounds MMR history`;
  const description = live
    ? `${name} is ranked #${live.rank} in ${region} Hearthstone Battlegrounds with ${mmr} MMR. Rating history, peak MMR and Twitch status.`
    : `Hearthstone Battlegrounds MMR history and peak rating of ${name} (${region}).`;

  const url = `${getSiteBaseUrl()}/player/${encodeURIComponent(name)}`;
  const query = new URLSearchParams({ rating: String(rating ?? 0), rank: String(live?.rank ?? '-'), region, peak: String(peak) });
  const image = `${getSiteBaseUrl()}/api/og/player/${encodeURIComponent(name)}?${query}`;

  return {
    title,
    description,
    openGraph: { title, description, url, type: 'profile', images: [{ url: image, width: 1200, height: 630, alt: `${name} MMR Stats` }] },
    twitter: { title, description, card: 'summary_large_image', images: [image] },
    alternates: { canonical: url },
    // Nothing to show yet or any more: keep it out of the index
    ...(!live && history.length === 0 && { robots: { index: false, follow: true } }),
  };
}

export default async function PlayerPage({ params }: Props) {
  const decodedName = safeDecode((await params).name);
  const player = await loadPlayer(decodedName);
  if (!player) notFound();

  const { accountid, live, region, others, history, stats, rating, peak } = player;
  // One URL per player, whatever the capitalisation of the link
  if (accountid !== decodedName) permanentRedirect(`/player/${encodeURIComponent(accountid)}`);

  const nearby = live
    ? (await getNearbyPlayers(region, live.rank).catch(() => [])).filter(p => p.accountId !== accountid)
    : [];

  const initialData = {
    historyData: history.map((h) => ({
      mmr: h.rating,
      date: new Date(h.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      timestamp: new Date(h.created_at).getTime(),
      fullDate: h.created_at,
    })),
    liveData: live,
    stats,
    latestSnapshotRating: history.at(-1)?.rating ?? null,
    playerRegion: region,
  };

  const baseUrl = getSiteBaseUrl();

  return (
    <>
      <JsonLd data={breadcrumbs([
        { name: 'Leaderboard', url: baseUrl },
        { name: `${region} leaderboard`, url: homeHref(region, 1) === '/' ? baseUrl : `${baseUrl}${homeHref(region, 1)}` },
        { name: accountid, url: `${baseUrl}/player/${encodeURIComponent(accountid)}` },
      ])} />
      <PlayerPageClient decodedName={accountid} initialData={initialData}>
        <PlayerSummary name={accountid} region={region} rank={live?.rank ?? null} rating={rating} peak={peak} nearby={nearby} others={others} />
      </PlayerPageClient>
    </>
  );
}
