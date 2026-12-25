import type { Metadata } from 'next';
import { getSiteBaseUrl } from '@/lib/home';
import { getPatchNotes } from '@/lib/patchNotes';
import PatchNotesList from './PatchNotesList';
import T from '@/components/Translated';

export async function generateMetadata(): Promise<Metadata> {
  const baseUrl = getSiteBaseUrl();
  const patchNotes = await getPatchNotes();
  const latestPatch = patchNotes[0];

  return {
    title: 'Battlegrounds Patch Notes',
    alternates: { canonical: `${baseUrl}/patch-notes` },
    description: latestPatch?.summary ?? 'Latest Hearthstone Battlegrounds patch notes, balance changes, and meta updates. Stay current with the newest BG changes.',
    openGraph: {
      title: 'Battlegrounds Patch Notes',
      description: 'Latest Hearthstone Battlegrounds patch notes and balance changes',
      url: `${baseUrl}/patch-notes`,
      type: 'article',
      siteName: 'Hearthstone Battlegrounds Leaderboard',
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Battlegrounds Patch Notes',
      description: 'Latest Hearthstone Battlegrounds patch notes and balance changes',
    },
  };
}

export const revalidate = 3600;

export default async function PatchNotesPage() {
  const patchNotes = await getPatchNotes();

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>
      <div style={{
        position: 'relative',
        borderBottom: '1px solid var(--border-dim)',
        background: 'var(--bg-surface)',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 1,
          background: 'linear-gradient(90deg, transparent, var(--accent), transparent)',
        }} />

        <div style={{ maxWidth: 880, margin: '0 auto', padding: '24px 20px 0' }}>
          <div style={{ marginBottom: 20 }}>
            <h1 style={{
              fontSize: 'clamp(22px, 4vw, 32px)',
              fontWeight: 800,
              letterSpacing: '-0.03em',
              color: 'var(--text-primary)',
              margin: '0 0 4px',
              lineHeight: 1.2,
            }}>
              <T k="patchTitle" />
            </h1>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0, fontWeight: 400 }}>
              <T k="patchSub" />
            </p>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 880, margin: '0 auto', padding: '24px 20px 64px' }}>
        <PatchNotesList patchNotes={patchNotes} />
      </div>
    </div>
  );
}
