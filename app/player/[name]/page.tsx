import type { Metadata } from 'next';
import { getPlayerLiveStats } from '@/lib/blizzard';
import { getPlayerHistory } from '@/lib/playerHistory';
import { supabaseAdmin } from '@/lib/supabase';
import { computeStats } from '@/lib/stats';
import PlayerPageClient from './PlayerPageClient';

// ISR: player pages are generated on first request and cached at the CDN
export const revalidate = 600;

// Return an empty array to enable runtime ISR for all player paths
export function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ name: string }>;
};

function getBaseUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const name = decodeURIComponent((await params).name);

  let rating = 0;
  let rank = '-';
  let region = 'EU';

  try {
    const live = await getPlayerLiveStats(name);
    if (live) {
      rating = live.rating;
      rank = String(live.rank);
      region = live.region;
    }
  } catch {
    // Use defaults if fetch fails
  }

  const title = `${name} — Hearthstone Battlegrounds Stats`;
  const description = `View MMR history, live ranking, and Twitch status for Hearthstone Battlegrounds player ${name}.`;

  const baseUrl = getBaseUrl();
  const url = `${baseUrl}/player/${encodeURIComponent(name)}`;
  const ogImage = `${baseUrl}/api/og/player/${encodeURIComponent(name)}?rating=${rating}&rank=${rank}&region=${region}&peak=${rating}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url,
      type: 'profile',
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${name} MMR Stats` }],
    },
    twitter: {
      title,
      description,
      card: 'summary_large_image',
      images: [ogImage],
    },
    alternates: {
      canonical: url,
    },
  };
}

export default async function PlayerPage({ params }: Props) {
  const { name } = await params;
  const decodedName = decodeURIComponent(name);

  const [liveResult, twitchResult] = await Promise.all([
    getPlayerLiveStats(decodedName).catch(() => null),
    (async () => {
      try {
        const { data: socials } = await supabaseAdmin
          .from('player_socials')
          .select('twitchusername')
          .ilike('accountid', decodedName)
          .single();
        return socials?.twitchusername || null;
      } catch {
        return null;
      }
    })(),
  ]);

  const playerRegion = liveResult?.region;
  const historyResult = await getPlayerHistory(decodedName, playerRegion);

  const historyData = historyResult.map((h) => ({
    mmr: h.rating,
    date: new Date(h.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    timestamp: new Date(h.created_at).getTime(),
    fullDate: h.created_at,
  }));

  const stats = computeStats(historyResult);
  const latestSnapshotRating = historyResult.length > 0 ? historyResult[historyResult.length - 1].rating : null;

  let twitchData = null;
  if (twitchResult) {
    twitchData = {
      username: twitchResult,
      isLive: false,
    };
  }

  const initialData = {
    historyData,
    liveData: liveResult,
    twitchData,
    stats,
    latestSnapshotRating,
    playerRegion,
  };

  return (
    <PlayerPageClient
      decodedName={decodedName}
      initialData={initialData}
    />
  );
}
