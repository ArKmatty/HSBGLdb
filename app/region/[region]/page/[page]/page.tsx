import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import HomeContent from '@/components/HomeContent';
import { buildHomeMetadata, getSiteBaseUrl, parseRegionSlug } from '@/lib/home';

// ISR: paginated region paths are generated on first request and then cached at the CDN
export const revalidate = 180;

export function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ region: string; page: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { region, page: pageParam } = await params;
  const parsed = parseRegionSlug(region);
  const page = parseInt(pageParam, 10);
  if (!parsed || !Number.isInteger(page) || page < 1) return {};
  return buildHomeMetadata({ parsed, page, baseUrl: getSiteBaseUrl() });
}

export default async function RegionPage({ params }: Props) {
  const { region, page: pageParam } = await params;
  const parsed = parseRegionSlug(region);
  const page = parseInt(pageParam, 10);
  if (!parsed || !Number.isInteger(page) || page < 1) notFound();

  return (
    <HomeContent
      regions={parsed.regions}
      isMultiRegion={parsed.isMultiRegion}
      displayRegion={parsed.displayRegion}
      slug={parsed.slug}
      currentPage={page}
    />
  );
}
