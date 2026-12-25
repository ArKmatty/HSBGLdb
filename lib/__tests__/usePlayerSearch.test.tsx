import { describe, it, expect, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';

const { search } = vi.hoisted(() => ({ search: vi.fn() }));
vi.mock('@/app/actions/player', () => ({ searchPlayers: search }));

import { usePlayerSearch } from '../usePlayerSearch';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('usePlayerSearch', () => {
  it('waits for 3 characters and ignores answers for an older query', async () => {
    vi.useFakeTimers();
    const answers: Record<string, (v: unknown) => void> = {};
    search.mockImplementation((q: string) => new Promise(resolve => { answers[q] = resolve; }));
    const answer = (q: string) => answers[q]({ success: true, players: [{ accountId: q, rating: 1 }] });

    let result!: ReturnType<typeof usePlayerSearch>;
    function Probe({ query }: { query: string }) { result = usePlayerSearch(query); return null; }
    const root = createRoot(document.createElement('div'));
    // Two acts: effects run when the first one ends, then the debounce timer can fire
    const type = async (query: string) => {
      await act(async () => root.render(<Probe query={query} />));
      await act(() => vi.advanceTimersByTimeAsync(300));
    };

    await type('ab');
    expect(search).not.toHaveBeenCalled();
    await type('abc');
    expect(result.searching).toBe(true);
    await type('abcd');
    await act(async () => { answer('abcd'); answer('abc'); });
    expect(result).toEqual({ suggestions: [{ accountId: 'abcd', rating: 1 }], searching: false, failed: false });
    await type('');
    expect(result.suggestions).toEqual([]);
    vi.useRealTimers();
  });
});
