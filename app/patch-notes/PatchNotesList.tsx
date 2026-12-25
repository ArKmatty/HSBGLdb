"use client";

import Link from 'next/link';
import { ScrollText } from 'lucide-react';
import { useTranslations } from '@/lib/locale';
import { ShortDate } from '@/components/Translated';
import type { PatchNoteSummary } from '@/lib/patchNotes';

interface PatchNotesListProps {
  patchNotes: PatchNoteSummary[];
}

export default function PatchNotesList({ patchNotes }: PatchNotesListProps) {
  const t = useTranslations();
  if (!patchNotes || patchNotes.length === 0) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 48,
        gap: 12,
        color: 'var(--text-muted)',
        textAlign: 'center',
      }}>
        <ScrollText size={32} style={{ opacity: 0.4, marginBottom: 4 }} />
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
          {t.noPatches}
        </span>
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          {t.noPatchesDesc}
        </span>
      </div>
    );
  }

  return (
    <div className="patch-grid">
      {patchNotes.map((patch, idx) => (
        <Link key={patch.id} href={`/patch-notes/${patch.id}`} className={`patch-card${idx === 0 ? ' is-latest' : ''}`}>
          <div className="patch-card-image" aria-hidden="true" style={patch.image_url ? { backgroundImage: `url(${patch.image_url})` } : undefined}>
            {!patch.image_url && 'BG'}
          </div>
          <div className="patch-card-body">
            <ShortDate iso={patch.published_at} />
            <h2>{patch.title}</h2>
            {patch.summary && <p>{patch.summary}</p>}
          </div>
        </Link>
      ))}
    </div>
  );
}
