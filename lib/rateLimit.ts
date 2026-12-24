import { headers } from 'next/headers';

/**
 * Per-IP limiter for server actions.
 * shortcut: memory is per server instance; use a shared store if abuse gets through.
 */
export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return async function allow(): Promise<boolean> {
    const list = await headers();
    const ip = list.get('x-forwarded-for') || list.get('x-real-ip') || 'unknown';
    const now = Date.now();
    const entry = hits.get(ip);

    if (!entry || entry.resetAt <= now) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (entry.count >= max) return false;
    entry.count++;
    return true;
  };
}
