const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const STEP_MS = 6 * 60 * 60 * 1000;
// shortcut: at most 400 steps (100 days) per run; a larger backlog finishes on the next runs
const MAX_STEPS = 400;

/** Delete history older than 30 days, a few hours at a time so no statement times out. */
export async function cleanupOldRows(supabase) {
  const cutoff = Date.now() - RETENTION_MS;
  for (let step = 0; step < MAX_STEPS; step++) {
    const { data, error } = await supabase
      .from('leaderboard_history')
      .select('created_at')
      .lt('created_at', new Date(cutoff).toISOString())
      .order('created_at', { ascending: true })
      .limit(1);
    if (error) return console.warn('[SYNC] Cleanup read failed:', error.message);
    if (!data?.length) return console.log(`[SYNC] Cleanup done in ${step} steps`);

    const bound = Math.min(new Date(data[0].created_at).getTime() + STEP_MS, cutoff);
    const { error: deleteError } = await supabase
      .from('leaderboard_history')
      .delete()
      .lt('created_at', new Date(bound).toISOString());
    if (deleteError) return console.warn('[SYNC] Cleanup delete failed:', deleteError.message);
  }
}
