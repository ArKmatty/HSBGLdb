import { useEffect, useState } from 'react';
import { searchPlayers } from '@/app/actions/player';

export type PlayerSuggestion = { accountId: string; rating: number };

const NONE: PlayerSuggestion[] = [];

/** Debounced player search (3+ characters). While searching, the previous suggestions remain. */
export function usePlayerSearch(query: string) {
  const [answer, setAnswer] = useState({ query: '', players: NONE, failed: false });
  const active = query.length >= 3;

  useEffect(() => {
    if (query.length < 3) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const response = await searchPlayers(query).catch(() => null);
      if (!cancelled) setAnswer({ query, players: response?.success ? response.players : NONE, failed: !response?.success });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return {
    suggestions: active ? answer.players : NONE,
    searching: active && answer.query !== query,
    failed: active && answer.query === query && answer.failed,
  };
}
