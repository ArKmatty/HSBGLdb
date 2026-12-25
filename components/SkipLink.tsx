"use client";
import { useTranslations } from '@/lib/locale';

export default function SkipLink() {
  const t = useTranslations();
  return (
    <a
      className="skip-link"
      href="#main-content"
      style={{
        zIndex: 9999,
        padding: "12px 24px",
        background: "var(--accent)",
        color: "var(--on-accent)",
        fontWeight: 600,
        textDecoration: "none",
        borderRadius: 8,
      }}
    >
      {t.skip}
    </a>
  );
}
