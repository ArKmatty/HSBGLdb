import { supabaseAdmin } from '@/lib/supabase';
import { getSiteBaseUrl } from '@/lib/home';
import { getPatchNotes } from '@/lib/patchNotes';

// Rebuilt once a day
export const revalidate = 86400;

export default async function sitemap() {
  const cleanBaseUrl = getSiteBaseUrl();
  
  // EU page 1 lives at the root URL; other regions use path-based ISR routes
  const regionUrls = ['us', 'ap', 'cn', 'all'].map(region => ({
    url: `${cleanBaseUrl}/region/${region}`,
    changeFrequency: 'hourly' as const,
    priority: 0.9,
  }));

  // Static pages that always exist
  const staticPages = [
    {
      url: cleanBaseUrl,
      changeFrequency: 'hourly' as const,
      priority: 1,
    },
    {
      url: `${cleanBaseUrl}/patch-notes`,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    },
  ];

  // Every ranked player, read in pages: PostgREST caps a response at 1000 rows
  let playerUrls: Array<{ url: string; changeFrequency: string; priority: number }> = [];
  try {
    const topPlayers: Array<{ accountId: string }> = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabaseAdmin
        .from('players')
        .select('accountId')
        .eq('in_top', true)
        .order('region')
        .order('accountId')
        .range(from, from + 999);
      if (error) throw error;
      topPlayers.push(...data);
      if (data.length < 1000) break;
    }

    if (topPlayers.length) {
      const seen = new Set<string>();
      playerUrls = topPlayers
        .filter(p => {
          const key = p.accountId.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .map(p => ({
          url: `${cleanBaseUrl}/player/${encodeURIComponent(p.accountId)}`,
          changeFrequency: 'daily' as const,
          priority: 0.7,
        }));
    }
  } catch (error) {
    console.error('[Sitemap] Error fetching players:', error);
    // Graceful degradation — sitemap still works without player URLs
  }

  // The publication date is the only "last modified" we know to be true
  const patchUrls = (await getPatchNotes()).map(p => ({
    url: `${cleanBaseUrl}/patch-notes/${p.id}`,
    lastModified: new Date(p.published_at),
  }));

  return [
    ...staticPages,
    ...regionUrls,
    ...patchUrls,
    ...playerUrls,
  ];
}
