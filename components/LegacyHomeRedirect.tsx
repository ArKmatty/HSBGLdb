"use client";

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { homeHref } from '@/lib/home';

const VALID_REGIONS = new Set(['eu', 'us', 'ap', 'cn']);

/**
 * Legacy leaderboard URLs used query strings (/?region=US&page=2).
 * Redirect them client-side to the canonical path-based ISR routes so the
 * home page stays fully static (no server function / proxy invocation).
 */
export default function LegacyHomeRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const regionParams = searchParams.getAll('region');
    const pageParam = searchParams.get('page');

    if (regionParams.length === 0 && pageParam === null) return;

    const parts = regionParams
      .flatMap(r => r.split(','))
      .map(r => r.trim().toLowerCase())
      .filter(Boolean);

    let slug: string;
    if (parts.includes('all')) {
      slug = 'all';
    } else {
      const valid = parts.filter(p => VALID_REGIONS.has(p));
      slug = valid.length > 0 ? Array.from(new Set(valid)).join('-') : 'eu';
    }

    const parsedPage = parseInt(pageParam || '1', 10);
    const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

    const target = homeHref(slug, page);
    const current = `/${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
    if (target !== current) {
      router.replace(target);
    }
  }, [router, searchParams]);

  return null;
}
