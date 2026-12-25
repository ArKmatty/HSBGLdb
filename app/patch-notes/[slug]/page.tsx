import type { Metadata } from 'next';
import { getSiteBaseUrl } from '@/lib/home';
import Image from 'next/image';
import { getPatchNote, getPatchNotes } from '@/lib/patchNotes';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PatchBlocks from '@/components/PatchBlocks';
import T from '@/components/Translated';

interface PatchNotePageProps {
  params: Promise<{ slug: string }>;
}

export const revalidate = 3600;

export async function generateMetadata({ params }: PatchNotePageProps): Promise<Metadata> {
  const { slug } = await params;
  const patch = await getPatchNote(slug);

  if (!patch) {
    return { title: 'Patch Note Not Found' };
  }

  return {
    title: `${patch.title} | Battlegrounds Patch Notes`,
    alternates: { canonical: `${getSiteBaseUrl()}/patch-notes/${slug}` },
    description: patch.summary || `Battlegrounds patch notes for ${patch.title}`,
  };
}

export async function generateStaticParams() {
  const patchNotes = await getPatchNotes();
  return patchNotes.map(p => ({ slug: p.id }));
}

export default async function PatchNotePage({ params }: PatchNotePageProps) {
  const { slug } = await params;
  const patch = await getPatchNote(slug);
  if (!patch) notFound();

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>
      <div style={{ maxWidth: 800, margin: '0 auto', padding: '32px 20px 64px' }}>
        <Link 
          href="/patch-notes" 
          style={{ 
            color: 'var(--accent)', 
            textDecoration: 'none', 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: 8, 
            marginBottom: 24,
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          ← <T k="backToPatches" />
        </Link>

        <article style={{ background: 'var(--bg-surface)', borderRadius: 16, border: '1px solid var(--border-dim)', overflow: 'hidden' }}>
          {patch.image_url ? (
            <div style={{ position: 'relative', height: 'clamp(180px, 30vw, 280px)', overflow: 'hidden' }}>
              <Image
                src={patch.image_url}
                alt={patch.title}
                fill
                style={{ objectFit: 'cover' }}
                sizes="(max-width: 800px) 100vw, 800px"
              />
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, var(--bg-surface) 0%, transparent 50%)' }} />
            </div>
          ) : (
            <div style={{ height: 200, background: 'linear-gradient(135deg, var(--accent) 0%, var(--bg-elevated) 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 64, fontWeight: 800, color: 'var(--bg-base)', opacity: 0.2 }}>BG</span>
            </div>
          )}

          <div style={{ padding: 24 }}>
            <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
              <span style={{ background: 'var(--accent)', color: 'var(--on-accent)', fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Battlegrounds
              </span>
              <span style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)', fontSize: 12, padding: '4px 10px', borderRadius: 6 }}>
                {new Date(patch.published_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}
              </span>
            </div>

            <h1 style={{ fontSize: 'clamp(24px, 4vw, 32px)', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 16px', lineHeight: 1.2 }}>
              {patch.title}
            </h1>

            {patch.summary && (
              <p style={{ fontSize: 18, color: 'var(--text-secondary)', margin: '0 0 24px', lineHeight: 1.6 }}>
                {patch.summary}
              </p>
            )}

            <a
              href={patch.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-block',
                marginBottom: 24,
                padding: '10px 16px',
                borderRadius: 8,
                border: '1px solid var(--border-mid)',
                background: 'var(--bg-elevated)',
                color: 'var(--accent)',
                fontSize: 14,
                fontWeight: 500,
                textDecoration: 'none',
              }}
            >
              <T k="source" /> →
            </a>

            <div style={{ borderTop: '1px solid var(--border-dim)', paddingTop: 24 }}>
              <PatchBlocks blocks={patch.blocks} />
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}