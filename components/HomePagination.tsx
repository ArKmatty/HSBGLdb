"use client";

import Link from 'next/link';
import { useTranslations } from '@/lib/locale';

const BTN_STYLE: React.CSSProperties = {
  padding: '12px 20px',
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 500,
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-dim)',
  color: 'var(--text-secondary)',
  transition: 'border-color 150ms, color 150ms, transform 150ms, box-shadow 150ms',
};

export default function HomePagination({
  currentPage,
  hasNext,
  prevHref,
  nextHref,
}: {
  currentPage: number;
  hasNext: boolean;
  prevHref: string | null;
  nextHref: string | null;
}) {
  const t = useTranslations();

  return (
    <nav aria-label="Pagination" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 28 }} className="animate-fade-in">
      {prevHref && (
        <Link href={prevHref} style={BTN_STYLE} className="pagination-btn">
          {t.previous}
        </Link>
      )}
      <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>
        {t.page} {currentPage}
      </span>
      {hasNext && nextHref && (
        <Link href={nextHref} style={BTN_STYLE} className="pagination-btn">
          {t.next}
        </Link>
      )}
    </nav>
  );
}
