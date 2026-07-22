import type { Metadata, ResolvingMetadata } from 'next';
import { headers } from 'next/headers';
import { getPlayerLiveStats } from '@/lib/blizzard';
import { supabaseAdmin } from '@/lib/supabase';
import { computeStats } from '@/lib/stats';
import { detectLocale, translations } from '@/lib/i18n';
import PlayerPageClient from './PlayerPageClient';

type Props = {
  params: Promise<{ name: string }>;
  searchParams: Promise<{ region?: string }>;
};

function getBaseUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');
}

export async function generateMetadata(
  { params }: Props,
  parent: ResolvingMetadata,
): Promise<Metadata> {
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

  const previous = await parent;
  const title = `${name} — Hearthstone Battlegrounds Stats`;
  const description = `View MMR history, live ranking, and Twitch status for Hearthstone Battlegrounds player ${name}.`;

  const baseUrl = getBaseUrl();
  const url = `${baseUrl}/player/${encodeURIComponent(name)}`;
  const ogImage = `${baseUrl}/api/og/player/${encodeURIComponent(name)}?rating=${rating}&rank=${rank}&region=${region}&peak=${rating}`;

  return {
    title,
    description,
    openGraph: {
      ...previous.openGraph,
      title,
      description,
      url,
      type: 'profile',
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${name} MMR Stats` }],
    },
    twitter: {
      ...previous.twitter,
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

export default async function PlayerPage({ params, searchParams }: Props) {
  const { name } = await params;
  const { region: urlRegion } = await searchParams;
  const decodedName = decodeURIComponent(name);
  const locale = detectLocale(await headers());
  const t = translations[locale];

  let playerRegion: string | undefined = urlRegion?.toUpperCase();

  const [liveResult, twitchResult] = await Promise.all([
    getPlayerLiveStats(decodedName, playerRegion).catch(() => null),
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

  if (liveResult) {
    playerRegion = playerRegion || liveResult.region;
  }

  const historyResult = await (async () => {
    try {
      let query = supabaseAdmin
        .from('leaderboard_history')
        .select('rating, created_at, rank, region')
        .eq('accountId', decodedName);

      if (playerRegion) {
        query = query.eq('region', playerRegion);
      }

      query = query.order('created_at', { ascending: true }).limit(500);
      const { data: history, error } = await query;

      if (error) throw error;
      return history || [];
    } catch (err) {
      console.error('[PlayerPage] History fetch error:', err);
      return [];
    }
  })();

  const historyData = historyResult.map((h: { rating: number; created_at: string }) => ({
    mmr: h.rating,
    date: new Date(h.created_at).toLocaleTimeString(locale === 'it' ? 'it-IT' : 'en-US', { hour: '2-digit', minute: '2-digit' }),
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
      urlRegion={urlRegion?.toUpperCase()}
      locale={locale}
      t={t}
      initialData={initialData}
    />
  );
}
