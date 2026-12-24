import { getLeaderboard, getMultiRegionLeaderboard } from '@/lib/blizzard';
import { getMoversAndFallers } from '@/lib/snapshots';
import { homeHref, MAX_PAGE } from '@/lib/home';
import LeaderboardTable from './LeaderboardTable';
import TopMoversWidget from './TopMoversWidget';
import RecentSearches from './RecentSearches';
import ScrollToTop from './ScrollToTop';
import DataFreshness from './DataFreshness';
import WatchlistWidget from './WatchlistWidget';
import HomePagination from './HomePagination';
import T from './Translated';

interface HomeContentProps {
  regions: string[];
  isMultiRegion: boolean;
  displayRegion: string;
  slug: string;
  currentPage: number;
}

export default async function HomeContent({
  regions,
  isMultiRegion,
  displayRegion,
  slug,
  currentPage,
}: HomeContentProps) {
  const region = regions[0] === 'ALL' ? 'EU' : regions[0];

  const [players, moversAndFallers] = await Promise.all([
    isMultiRegion
      ? getMultiRegionLeaderboard(regions.filter(r => r !== 'ALL'), currentPage)
      : getLeaderboard(regions[0], currentPage),
    getMoversAndFallers(region),
  ]);

  const { movers: topMovers, fallers: topFallers } = moversAndFallers;

  // Note: Twitch statuses now fetched client-side for faster FCP
  const now = new Date().getTime();

  return (
    <main style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>

      {/* ── Freshness indicator ── */}
      <div style={{
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border-dim)',
      }}>
        <div style={{ maxWidth: 880, margin: '0 auto', padding: '8px 20px' }}>
          <DataFreshness lastUpdated={now} />
        </div>
      </div>

      {/* ── Content ── */}
      <div style={{ maxWidth: 880, margin: '0 auto', padding: '32px 20px 64px' }}>
        {/* Page title */}
        <div style={{ marginBottom: 28 }} className="animate-fade-in">
          <h1 style={{
            fontSize: 'clamp(22px, 4vw, 32px)',
            fontWeight: 800,
            letterSpacing: '-0.03em',
            color: 'var(--text-primary)',
            margin: '0 0 4px',
            lineHeight: 1.2,
          }}>
            Hearthstone Battlegrounds{isMultiRegion ? '' : ` — ${displayRegion}`}
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0, fontWeight: 400 }}>
            {isMultiRegion ? 'Combined rankings across all regions' : <T k="subtitle" />}
          </p>
        </div>

        {/* Widget sections with proper spacing */}
        <section style={{ marginBottom: 32 }}>
          <RecentSearches />
        </section>

        <section style={{ marginBottom: 32 }}>
          <WatchlistWidget />
        </section>

        <section style={{ marginBottom: 32 }}>
          <TopMoversWidget players={topMovers} fallers={topFallers} />
        </section>

        <section>
          <LeaderboardTable players={players} />
        </section>

        {/* Pagination */}
        <HomePagination
          currentPage={currentPage}
          hasNext={players.length >= 10 && currentPage < MAX_PAGE}
          prevHref={currentPage > 1 ? homeHref(slug, currentPage - 1) : null}
          nextHref={homeHref(slug, currentPage + 1)}
        />

        {/* SEO description section */}
        <section style={{ marginTop: 48, paddingTop: 24, borderTop: '1px solid var(--border-dim)' }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
            About Hearthstone Battlegrounds Leaderboard
          </h2>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            <p style={{ marginBottom: 12 }}>
              Hearthstone BG Leaderboard provides live <strong style={{ color: 'var(--text-primary)' }}>Hearthstone Battlegrounds MMR rankings</strong> for top players across all competitive regions: <strong style={{ color: 'var(--text-primary)' }}>Europe (EU)</strong>, <strong style={{ color: 'var(--text-primary)' }}>Americas (US)</strong>, <strong style={{ color: 'var(--text-primary)' }}>Asia-Pacific (AP)</strong>, and <strong style={{ color: 'var(--text-primary)' }}>China (CN)</strong>. Track real-time rating changes, historical trends, and player performance over the last 24 hours, 7 days, and 30 days.
            </p>
            <p style={{ marginBottom: 12 }}>
              Monitor <strong style={{ color: 'var(--text-primary)' }}>MMR trends</strong>, discover top movers and biggest fallers in the Battlegrounds ladder, and watch live Twitch streams from ranked players. Search any player by name to view their detailed rating history, peak MMR, and match statistics.
            </p>
            <p style={{ marginBottom: 0 }}>
              Data updates automatically every few minutes from the official Blizzard API. Whether you&apos;re tracking your climb to Legend or watching the top 100 race for rank #1, Hearthstone BG Leaderboard gives you the competitive edge in Hearthstone Battlegrounds.
            </p>
          </div>
        </section>
      </div>
      <ScrollToTop />
    </main>
  );
}
