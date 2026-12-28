import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({ supabaseAdmin: { from: () => ({ insert: async () => ({ error: null }) }) } }));
vi.mock('@/lib/rateLimit', () => ({ createRateLimiter: () => async () => true }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { submitSocialLink } from '../../app/actions/socials';

const submit = async (platform: string, username: string) =>
  (await submitSocialLink({ playerName: 'p', platform, username })).success;

describe('social username rules', () => {
  it('allows periods for Discord only', async () => {
    expect(await submit('discord', 'user.name_1')).toBe(true);
    expect(await submit('discord', 'user#0000')).toBe(false);
    expect(await submit('twitch', 'user.name')).toBe(false);
    expect(await submit('twitch', 'user-name')).toBe(true);
  });
});
