import type { Metadata } from 'next';

export const REGION_CODES = ['EU', 'US', 'AP', 'CN'] as const;

// Deeper pages only serve crawlers: each one costs a render and 10 Blizzard calls.
export const MAX_PAGE = 40;

export function getSiteBaseUrl(): string {
  // A trailing slash in the env var would produce "//player/x" canonicals
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://hsbg-ldb.vercel.app').replace(/\/+$/, '');
}

const REGION_NAMES: Record<string, string> = {
  EU: 'Europe',
  US: 'Americas',
  AP: 'Asia-Pacific',
  CN: 'China',
};

export interface ParsedRegion {
  regions: string[];
  isMultiRegion: boolean;
  displayRegion: string;
  /** Canonical lowercase slug: "eu", "us", "ap", "cn" or "all" */
  slug: string;
}

/**
 * Parse a region slug used in /region/[region] routes.
 * Accepts "eu", "us", "ap", "cn", "all". Old hyphen combinations (e.g. "eu-us")
 * resolve to "all", so callers can redirect when the slug differs from the URL.
 */
export function parseRegionSlug(rawSlug: string): ParsedRegion | null {
  const normalized = rawSlug.trim().toLowerCase();
  if (!normalized) return null;

  if (normalized === 'all') {
    return {
      regions: [...REGION_CODES],
      isMultiRegion: true,
      displayRegion: 'All Regions',
      slug: 'all',
    };
  }

  const parts = normalized.split('-').filter(Boolean);
  if (parts.length === 0) return null;

  const upper = parts.map(p => p.toUpperCase());
  const valid = upper.every(r => (REGION_CODES as readonly string[]).includes(r));
  if (!valid) return null;

  const unique = Array.from(new Set(upper));
  if (unique.length > 1) return parseRegionSlug('all');

  return {
    regions: unique,
    isMultiRegion: false,
    displayRegion: unique[0],
    slug: unique[0].toLowerCase(),
  };
}

/**
 * Canonical URL path for a leaderboard page.
 * EU page 1 lives at "/", other regions at "/region/[region]", pages > 1 at "/region/[region]/page/[page]".
 */
export function homeHref(slug: string, page: number): string {
  const s = slug.toLowerCase();
  if (page <= 1) {
    return s === 'eu' ? '/' : `/region/${s}`;
  }
  return `/region/${s}/page/${page}`;
}

export function buildHomeMetadata({
  parsed,
  page,
  baseUrl,
}: {
  parsed: ParsedRegion;
  page: number;
  baseUrl: string;
}): Metadata {
  const { isMultiRegion, regions, slug } = parsed;
  const pageLabel = page > 1 ? ` — Page ${page}` : '';

  const regionLabel = isMultiRegion
    ? 'All Regions'
    : regions.map(r => REGION_NAMES[r] || r).join(' + ');

  const title = `Hearthstone Battlegrounds Leaderboard${isMultiRegion ? '' : ` — ${regionLabel}`}${pageLabel}`;
  const description = isMultiRegion
    ? `Live MMR rankings for top Hearthstone Battlegrounds players across all regions. Track ratings, trends, and Twitch streams for EU, US, AP, and CN players.`
    : `Live MMR rankings for top Hearthstone Battlegrounds players in ${regionLabel}. Track ratings, trends, and Twitch streams for the best BG players.`;

  const href = homeHref(slug, page);
  const canonical = href === '/' ? baseUrl : `${baseUrl}${href}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
      siteName: 'Hearthstone Battlegrounds Leaderboard',
      locale: 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
    alternates: {
      canonical,
    },
  };
}
