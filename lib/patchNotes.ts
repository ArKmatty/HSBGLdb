import { unstable_cache } from 'next/cache';
import { supabaseAdmin } from './supabase';

/** Plain text block written by scripts/sync-patch-notes.mjs */
export interface PatchBlock {
  t: 'h' | 'li' | 'p';
  /** Heading level or list depth */
  l?: number;
  x: string;
}

export interface PatchNoteSummary {
  id: string;
  title: string;
  url: string;
  image_url: string | null;
  summary: string | null;
  published_at: string;
}

export interface PatchNote extends PatchNoteSummary {
  blocks: PatchBlock[];
}

const CACHE_SECONDS = 3600; // the sync runs every 2 hours
const SUMMARY_COLUMNS = 'id, title, url, image_url, summary, published_at';

const NOTHING_PUBLISHED = 'No published patch notes yet';

// Queries throw so that a failed or empty read is never cached as "no patch notes"
const queryList = unstable_cache(
  async (): Promise<PatchNoteSummary[]> => {
    const { data, error } = await supabaseAdmin
      .from('patch_notes')
      .select(SUMMARY_COLUMNS)
      .not('published_at', 'is', null) // rows of the old scraper have none
      .order('published_at', { ascending: false })
      .limit(30);
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error(NOTHING_PUBLISHED);
    return data;
  },
  ['patch-list'],
  { revalidate: CACHE_SECONDS, tags: ['patch-notes'] }
);

const queryOne = unstable_cache(
  async (id: string): Promise<PatchNote | null> => {
    const { data, error } = await supabaseAdmin
      .from('patch_notes')
      .select(`${SUMMARY_COLUMNS}, blocks`)
      .eq('id', id)
      .not('published_at', 'is', null)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },
  ['patch-one'],
  { revalidate: CACHE_SECONDS, tags: ['patch-notes'] }
);

// Both throw when the database fails, so the last good page stays up instead of an empty one or a 404
export async function getPatchNotes(): Promise<PatchNoteSummary[]> {
  try {
    return await queryList();
  } catch (err) {
    if (err instanceof Error && err.message === NOTHING_PUBLISHED) return [];
    throw err;
  }
}

export async function getPatchNote(id: string): Promise<PatchNote | null> {
  return queryOne(id);
}
