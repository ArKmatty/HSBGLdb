import { supabaseAdmin } from '@/lib/supabase';
import { getSiteBaseUrl } from '@/lib/home';

// Rebuilt once a day
export const revalidate = 86400;

export default async function sitemap() {
  const cleanBaseUrl = getSiteBaseUrl();
  
  // EU page 1 lives at the root URL; other regions use path-based ISR routes
  const regionUrls = ['us', 'ap', 'cn', 'all'].map(region => ({
    url: `${cleanBaseUrl}/region/${region}`,
    lastModified: new Date(),
    changeFrequency: 'hourly' as const,
    priority: 0.9,
  }));

  // Static pages that always exist
  const staticPages = [
    {
      url: cleanBaseUrl,
      lastModified: new Date(),
      changeFrequency: 'hourly' as const,
      priority: 1,
    },
    {
      url: `${cleanBaseUrl}/patch-notes`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    },
  ];

  // Every ranked player, read in pages: PostgREST caps a response at 1000 rows
  let playerUrls: Array<{ url: string; lastModified: Date; changeFrequency: string; priority: number }> = [];
  try {
    const topPlayers: Array<{ accountId: string; updated_at: string }> = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabaseAdmin
        .from('players')
        .select('accountId, updated_at')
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
          lastModified: new Date(p.updated_at),
          changeFrequency: 'daily' as const,
          priority: 0.7,
        }));
    }
  } catch (error) {
    console.error('[Sitemap] Error fetching players:', error);
    // Graceful degradation — sitemap still works without player URLs
  }

  return [
    ...staticPages,
    ...regionUrls,
    ...playerUrls,
  ];
}
