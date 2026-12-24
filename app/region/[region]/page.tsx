import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import HomeContent from '@/components/HomeContent';
import { buildHomeMetadata, getSiteBaseUrl, homeHref, parseRegionSlug } from '@/lib/home';

// ISR: all region paths are generated on first request and then cached at the CDN
export const revalidate = 600;

export function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ region: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { region } = await params;
  const parsed = parseRegionSlug(region);
  if (!parsed) return {};
  return buildHomeMetadata({ parsed, page: 1, baseUrl: getSiteBaseUrl() });
}

export default async function RegionHomePage({ params }: Props) {
  const { region } = await params;
  const parsed = parseRegionSlug(region);
  if (!parsed) notFound();
  if (parsed.slug !== region) permanentRedirect(homeHref(parsed.slug, 1));

  return (
    <HomeContent
      regions={parsed.regions}
      isMultiRegion={parsed.isMultiRegion}
      displayRegion={parsed.displayRegion}
      slug={parsed.slug}
      currentPage={1}
    />
  );
}
