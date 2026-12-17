import type { Metadata } from 'next';
import { Suspense } from 'react';
import HomeContent from '@/components/HomeContent';
import LegacyHomeRedirect from '@/components/LegacyHomeRedirect';
import { buildHomeMetadata, getSiteBaseUrl, parseRegionSlug } from '@/lib/home';

// ISR: CDN serves the cached HTML, function only runs on revalidation
export const revalidate = 180;

const DEFAULT_REGION = parseRegionSlug('eu')!;

export async function generateMetadata(): Promise<Metadata> {
  return buildHomeMetadata({
    parsed: DEFAULT_REGION,
    page: 1,
    baseUrl: getSiteBaseUrl(),
  });
}

export default function Home() {
  return (
    <>
      <Suspense fallback={null}>
        <LegacyHomeRedirect />
      </Suspense>
      <HomeContent
        regions={DEFAULT_REGION.regions}
        isMultiRegion={DEFAULT_REGION.isMultiRegion}
        displayRegion={DEFAULT_REGION.displayRegion}
        slug={DEFAULT_REGION.slug}
        currentPage={1}
      />
    </>
  );
}
