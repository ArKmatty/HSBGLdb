/**
 * Case-insensitive exact match on a player name. "_" and "%" are ILIKE wildcards, and PostgREST
 * reads "*" as one even when escaped, so hidden names ("******") are matched exactly.
 */
export function matchName<Q extends { eq(c: string, v: string): Q; ilike(c: string, v: string): Q }>(
  query: Q,
  column: string,
  name: string
): Q {
  return name.includes('*') ? query.eq(column, name) : query.ilike(column, name.replace(/[\\%_]/g, '\\$&'));
}
