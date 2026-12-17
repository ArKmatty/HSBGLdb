"use client";

import { useTranslations } from '@/lib/locale';
import type { Translations } from '@/lib/i18n';

export default function T({ k }: { k: keyof Translations }) {
  const t = useTranslations();
  return <>{t[k]}</>;
}
