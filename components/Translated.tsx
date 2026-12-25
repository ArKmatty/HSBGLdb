"use client";

import { useLocale, useTranslations } from '@/lib/locale';
import type { Translations } from '@/lib/i18n';

export default function T({ k }: { k: keyof Translations }) {
  const t = useTranslations();
  return <>{t[k]}</>;
}

/** Publication date in the visitor's language, e.g. "10 dic 2026". */
export function ShortDate({ iso }: Readonly<{ iso: string }>) {
  const tag = useLocale() === 'it' ? 'it-IT' : 'en-US';
  return (
    <time dateTime={iso}>
      {new Date(iso).toLocaleDateString(tag, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}
    </time>
  );
}
