import type { Metadata } from 'next';

export const REGION_CODES = ['EU', 'US', 'AP', 'CN'] as const;

// 4 regions × 500 tracked players, 100 per page
export const MAX_PAGE = 20;

export function getSiteBaseUrl(): string {
  // A trailing slash in the env var would produce "//player/x" canonicals
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://hsbg-ldb.vercel.app').replace(/\/+$/, '');
}

export const REGION_NAMES: Record<string, string> = {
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
  const href = homeHref(slug, page);
  const canonical = href === '/' ? baseUrl : `${baseUrl}${href}`;

  const region = isMultiRegion ? '' : regions[0];
  const regionLabel = isMultiRegion ? 'All Regions' : `${REGION_NAMES[region]} (${region})`;
  const pageLabel = page > 1 ? ` — Page ${page}` : '';

  // "/" answers the generic search; it shows EU but names every region
  const title = href === '/'
    ? 'Hearthstone Battlegrounds Leaderboard — Live MMR Rankings'
    : `Hearthstone Battlegrounds Leaderboard — ${regionLabel}${pageLabel}`;
  const description = href === '/'
    ? 'Hearthstone Battlegrounds leaderboard: the top 500 players of EU, US, AP and China with live MMR, 24h changes, rating history and player stats.'
    : isMultiRegion
      ? `The top Hearthstone Battlegrounds players of EU, US, AP and China in one ranking, with live MMR, 24h changes and player stats.${pageLabel}`
      : `Top 500 Hearthstone Battlegrounds players in ${regionLabel}: live MMR, 24h changes, rating history and player stats.${pageLabel}`;

  const images = [{ url: `${baseUrl}/api/og`, width: 1200, height: 630 }];

  return {
    title: { absolute: title },
    description,
    openGraph: {
      images,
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
      images: images.map(i => i.url),
    },
    alternates: {
      canonical,
    },
  };
}

/** Title tag of a patch page: says "Battlegrounds", and carries the site name only if it fits */
export function patchTitle(title: string): string {
  const clean = title.replace(/^\[[^\]]*\]\s*/, '');
  const named = /battlegrounds/i.test(clean) ? clean : `Battlegrounds ${clean}`;
  return named.length <= 50 ? `${named} | HSBGLdb` : named;
}

/** A route param as typed: a lone "%" is a valid player name, not an error */
export function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
