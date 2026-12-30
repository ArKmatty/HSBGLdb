import type { Metadata } from 'next';
import { getSiteBaseUrl, patchTitle } from '@/lib/home';
import Image from 'next/image';
import { getPatchNote, getPatchNotes } from '@/lib/patchNotes';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { notFound } from 'next/navigation';
import PatchBlocks from '@/components/PatchBlocks';
import JsonLd, { breadcrumbs } from '@/components/JsonLd';
import T, { ShortDate } from '@/components/Translated';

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

  const url = `${getSiteBaseUrl()}/patch-notes/${slug}`;
  const description = patch.summary || `Battlegrounds patch notes for ${patch.title}`;
  const images = [patch.image_url ?? `${getSiteBaseUrl()}/api/og?title=${encodeURIComponent(patch.title)}`];

  return {
    title: { absolute: patchTitle(patch.title) },
    description,
    alternates: { canonical: url },
    openGraph: { title: patch.title, description, url, type: 'article', publishedTime: patch.published_at, siteName: 'Hearthstone Battlegrounds Leaderboard', images },
    twitter: { card: 'summary_large_image', title: patch.title, description, images },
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

  const baseUrl = getSiteBaseUrl();
  const url = `${baseUrl}/patch-notes/${slug}`;

  return (
    <div className="page article">
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: patch.title,
        datePublished: patch.published_at,
        mainEntityOfPage: url,
        author: { '@type': 'Organization', name: 'Blizzard Entertainment' },
        isBasedOn: patch.url,
        ...(patch.image_url && { image: [patch.image_url] }),
      }} />
      <JsonLd data={breadcrumbs([
        { name: 'Leaderboard', url: baseUrl },
        { name: 'Patch notes', url: `${baseUrl}/patch-notes` },
        { name: patch.title, url },
      ])} />
      <div className="article-bar">
        <Link href="/patch-notes" className="link-muted">
          ← <T k="backToPatches" />
        </Link>
        <a href={patch.url} target="_blank" rel="noopener noreferrer" className="btn-outline source-link">
          <T k="source" /> <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>

      <article>
        <header style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 8 }}>
            <ShortDate iso={patch.published_at} />
          </div>
          <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)', fontWeight: 600, letterSpacing: '-0.03em', margin: '0 0 12px', lineHeight: 1.15 }}>
            {patch.title}
          </h1>
          {patch.summary && (
            <p style={{ fontSize: 18, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>{patch.summary}</p>
          )}
          {patch.image_url && (
            <div style={{ position: 'relative', aspectRatio: '21 / 9', overflow: 'hidden', borderRadius: 'var(--radius-lg)', marginTop: 24 }}>
              <Image src={patch.image_url} alt="" fill priority style={{ objectFit: 'cover' }} sizes="(max-width: 760px) 100vw, 720px" />
            </div>
          )}
        </header>

        <PatchBlocks blocks={patch.blocks} />

        <p className="article-next">
          <Link href="/"><T k="seeLeaderboard" /></Link>
          <Link href="/mmr"><T k="seeMmr" /></Link>
        </p>
      </article>
    </div>
  );
}
