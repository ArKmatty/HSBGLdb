"use client";

import { useTranslations } from '@/lib/locale';

export default function About() {
  const t = useTranslations();
  return (
    <section style={{ marginTop: 48, paddingTop: 24, borderTop: '1px solid var(--border-dim)', fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
      <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 12px' }}>{t.aboutTitle}</h2>
      <p style={{ margin: '0 0 12px' }}>{t.about1}</p>
      <p style={{ margin: 0 }}>{t.about2}</p>
    </section>
  );
}
