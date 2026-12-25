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
      images: [{ url: `${baseUrl}/api/og?title=Patch%20Notes`, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Battlegrounds Patch Notes',
      description: 'Latest Hearthstone Battlegrounds patch notes and balance changes',
      images: [`${baseUrl}/api/og?title=Patch%20Notes`],
    },
  };
}

export const revalidate = 3600;

export default async function PatchNotesPage() {
  const patchNotes = await getPatchNotes();

  return (
    <div className="page">
      <header style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 'clamp(24px, 4vw, 32px)', fontWeight: 600, letterSpacing: '-0.03em', margin: '0 0 4px', lineHeight: 1.2 }}>
          <T k="patchTitle" />
        </h1>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', margin: 0 }}>
          <T k="patchSub" />
        </p>
      </header>
      <PatchNotesList patchNotes={patchNotes} />
    </div>
  );
}
