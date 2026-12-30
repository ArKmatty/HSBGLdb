import { notFound } from 'next/navigation';
import { getLeaderboardPage, PAGE_SIZE } from '@/lib/blizzard';
import { homeHref } from '@/lib/home';
import LeaderboardTable from './LeaderboardTable';
import TopMoversWidget from './TopMoversWidget';
import ScrollToTop from './ScrollToTop';
import LeaderboardHeader from './LeaderboardHeader';
import About from './About';
import WatchlistWidget from './WatchlistWidget';
import HomePagination from './HomePagination';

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
  slug,
  currentPage,
}: HomeContentProps) {
  const { players, total, movers, fallers, updatedAt, syncedAt } = await getLeaderboardPage(regions, currentPage);
  if (currentPage > 1 && players.length === 0) notFound();

  const from = (currentPage - 1) * PAGE_SIZE + 1;

  return (
    <div style={{ maxWidth: 'var(--page-width)', margin: '0 auto', padding: '20px 16px 64px' }}>
      <LeaderboardHeader
        slug={slug}
        page={currentPage}
        from={players.length ? from : 0}
        to={players.length ? from + players.length - 1 : 0}
        total={total}
        updatedAt={updatedAt}
        syncedAt={syncedAt}
      />

      <div className="home-layout">
        <aside className="home-aside">
          <div className="panels">
            <TopMoversWidget players={movers} fallers={fallers} showRegion={isMultiRegion} />
            <WatchlistWidget />
          </div>
        </aside>

        <div className="home-main">
          <LeaderboardTable players={players} showRegion={isMultiRegion} />

          <HomePagination
            currentPage={currentPage}
            hasNext={currentPage * PAGE_SIZE < total}
            prevHref={currentPage > 1 ? homeHref(slug, currentPage - 1) : null}
            nextHref={homeHref(slug, currentPage + 1)}
          />
        </div>
      </div>

      <About />
      <ScrollToTop />
    </div>
  );
}
