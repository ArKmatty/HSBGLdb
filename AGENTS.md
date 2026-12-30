# AGENTS.md — Hearthstone Leaderboard

## Commands

```bash
npm run dev          # Start dev server (localhost:3000)
npm run build        # Production build
npm run start        # Start production server
npm run lint         # ESLint (eslint-config-next core-web-vitals + typescript)
npm test             # Vitest watch mode
npm run test:run     # Vitest single run
npx vitest path/to/test.test.ts  # Run a single test file
```

## Testing

- **Framework**: Vitest with `jsdom` environment and `@vitejs/plugin-react` (Node 22.22+).
- **Config**: `vitest.config.ts`. Includes `**/*.test.ts` and `**/*.test.tsx`; excludes `node_modules`, `.next`, `e2e`.
- **Env vars in tests**: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are auto-set to test placeholders.
- **Existing tests**: `lib/__tests__/`. Put new ones there or next to the source.

## Architecture

- **App Router** (`app/`) with Server Components by default.
- **Server Actions** (`app/actions/*.ts`) marked with `"use server"`.
- **Client Components** (`components/*.tsx`) marked with `"use client"`.
- **Data writes**: GitHub Actions runs `scripts/sync-leaderboard.mjs` (writes `leaderboard_history` and `players`) and `scripts/sync-patch-notes.mjs` (writes `patch_notes`); the app only reads them. A second weekly workflow runs `scripts/discover-socials.mjs`, which queues Twitch candidates in `social_submissions` as `pending` (`source` = `auto:*`; the form leaves `form`); its logs are public, so counts only.
- **Leaderboard**: top 500 per region, 100 per page. Live Blizzard data with the database as fallback; CN is database only.
- **Database**: schema in `supabase/migrations/` (applied by hand, in order). `players` = current state, `leaderboard_history` = rating changes only; both written by the `ingest_snapshot` SQL function.
- **MMR page**: `/mmr` shows the rating at top 1/10/50/100/200/500 per region (`lib/mmr.ts`), from the database only.
- **Player data**: rank and rating come from the database (`findPlayer`), Blizzard only when the player is missing. Table and Top Movers come from the same rows (`getLeaderboardPage`).
- **Player search**: one hook, `lib/usePlayerSearch.ts`, over the `searchPlayers` action.
- **Region codes**: `REGION_CODES` in `lib/home.ts` (the `.mjs` scripts keep their own copy).
- **Data layer**: Supabase — `supabase` (anon key, client-safe, RLS-protected) + `supabaseAdmin` (service role, server-only, bypasses RLS) + Blizzard API (`lib/blizzard.ts`).
- **Caching**: `unstable_cache` from `next/cache` with explicit revalidate times; `fetch` with `{ next: { revalidate: SECONDS } }` for external APIs.
- **Path aliases**: `@/*` maps to project root (configured in `tsconfig.json`).
- **Styling**: CSS design tokens in `app/globals.css` + Tailwind CSS v4 via PostCSS.
- **i18n**: `lib/i18n.ts` for internationalization (`Locale = 'en' | 'it'`).
- **Patch text**: `components/PatchBlocks.tsx` boxes "Dev Comment" paragraphs, titles the card a list refers to and labels `Old:`/`New:` items.
- **Player URLs**: one per player (`findPlayer`); other capitalisations 308, never-seen names 404, a database failure never 404s. Player pages and their queries revalidate every 2 hours (Vercel Active CPU is the tight limit).
- **Old URLs**: `/?region=&page=` redirect in `next.config.ts`.
- **Player chart**: when the drawn points are all equal, `PlayerPageClient` shortens the chart and shows a "stable" note.
- **Charts**: `recharts` for data visualization; `lucide-react` for icons.
- **Analytics**: `@vercel/analytics` for usage tracking.
- **Font**: `Inter` via `next/font/google` with `display: 'swap'`.
- **SEO**: Dynamic metadata via `generateMetadata`, JSON-LD structured data in layout, security headers in `next.config.ts`.

## Critical Conventions

### Styling
- **CSS classes in `app/globals.css`** for hover, focus, responsive and theme styles; inline `style={{ ... }}` is fine for one-off layout. No Tailwind utility classes in components (exception: layout-level classes in `layout.tsx`).
- Page containers use `--page-width` (nav, footer, leaderboard, player, patch notes); the patch article is narrower (`.article`).
- UI language: sentence case (no uppercase tracked labels), weights up to 600, no decorative gradients or hover lifts.
- Missing or unchanged values show `—`, not `0`.
- Publication dates use `ShortDate` (`components/Translated.tsx`), which follows the locale.
- All colors reference CSS custom properties (`--bg-base`, `--accent`, `--text-primary`, etc.) — never hardcode hex values. Exception: `global-error.tsx` hardcodes hex since it renders before CSS loads.
- Hover and focus effects in CSS, never by mutating `style` from `onMouseEnter`/`onFocus`. A property that changes on hover must live in the class, not inline (inline wins).

### TypeScript & Components
- **Strict mode enabled**, target ES2017 — no `any` unless unavoidable (e.g., Twitch API responses).
- Define interfaces for data shapes locally in component files (exception: shared types in `lib/types.ts`).
- Use `Readonly<>` for component props when appropriate.
- Server Components by default; add `"use client"` only when using hooks (`useState`, `useEffect`, `useRouter`).
- Use `Promise.all` for parallel data fetching in Server Components.
- **Next.js 15+ search params** use the `Promise<{...}>` pattern — always `await` them before accessing.

### Error Handling
- Server actions return typed envelopes: `{ success: boolean; data?: T; error?: string }`.
- **Never throw errors to client** from server actions.
- Use `try/catch` around external API calls (Blizzard, Twitch, Supabase).
- Log errors with `console.error` and context prefix (e.g., `[Ingest]`, `[Perf]`, `[Supabase]`).
- Graceful degradation: return empty arrays/objects rather than crashing.
- Validate user input at action boundaries before processing.
- `error.tsx` — client component with `reset()` and error logging.
- `global-error.tsx` — wraps `<html>`/`<body>`, hardcodes hex colors (CSS not yet loaded).
- `loading.tsx` — skeleton UI with `animation: 'pulse 2s infinite'`.

### Caching Strategy
- `unstable_cache` for expensive computations with explicit `revalidate` seconds.
- Cache tags for targeted revalidation (e.g., `{ tags: ['leaderboard'] }`).
- In-memory cooldown maps for rate-limited operations (see `app/actions/socials.ts` for login throttling).
- Document cache durations in comments.

### Server Actions
- All files in `app/actions/` must begin with `"use server"` directive.
- Return typed envelopes: `{ success: boolean; data?: T; error?: string }`.
- Use `revalidatePath()` after mutations to invalidate cached pages.
- Admin actions use cookie-based auth (`admin_auth`) with HMAC-signed session tokens (never store plaintext secrets).
- Rate-limited login (5 attempts, 15min lockout) via in-memory Map.
- Sanitize user input (e.g., strip HTML from usernames) before database operations.

### API Routes
- Use `cache: 'no-store'` for fresh data in API handlers.
- OG images use edge runtime with `ImageResponse` from `next/og`.
- CN region uses separate API endpoint (`webapi.blizzard.cn`) — handle in cron sync.

### Environment Variables
- **Client-safe**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`.
- **Server-only**: `BLIZZARD_CLIENT_ID/SECRET`, `TWITCH_CLIENT_ID/SECRET`, `ADMIN_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`.
- **Validation at module load**: `lib/supabase.ts` throws immediately if `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` are missing. Other env vars are read lazily or have fallbacks.
- Never log or expose secret values. Use placeholder fallbacks in development (see `.env.example`).

### Regional Handling
- **EU, US, AP**: Standard Blizzard API (`hearthstone.blizzard.com`).
- **CN**: Separate API (`webapi.blizzard.cn`) — data stored in database via cron sync for reliability; do not fetch live from CN API in user-facing paths.
- **Multi-region**: Combined leaderboard with cross-region sorting and ranking.

### Accessibility
- Modal dialogs must trap focus — use `useFocusTrap` hook from `lib/useFocusTrap.ts`.
- All interactive elements need `aria-label` when no visible text is present.
- Modal overlays should restore focus to the trigger element on close.
- Add `role="dialog"` and `aria-modal="true"` to modal containers.

## Imports & Naming

- Use absolute paths with `@/` alias for `lib/` and `app/` imports (e.g., `import { supabase } from '@/lib/supabase'`).
- Use relative paths for sibling/nearby files (e.g., `import LeaderboardTable from '../components/LeaderboardTable'`).
- Group imports in order: Next.js/core → external libraries → internal modules.
- `layout.tsx` owns the only `<main>`: pages and components use `<div>`.
- Default exports for components; named exports for utilities and server actions.
- **Naming**: Components PascalCase; functions camelCase with verb prefix; server actions camelCase verbs; constants UPPER_SNAKE_CASE; CSS variables kebab-case with namespace; interfaces/types PascalCase.

## Git

- Do not commit `.env.local` or any secrets.
- Commit messages: imperative mood, concise (e.g., "Add pagination to leaderboard").
- Keep commits focused on single logical changes.
