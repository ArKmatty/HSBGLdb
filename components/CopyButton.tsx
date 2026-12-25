"use client";
import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { useTranslations } from '@/lib/locale';

interface CopyButtonProps {
  text: string;
  label?: string;
}

export default function CopyButton({ text, label }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const t = useTranslations();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <button
      className="btn-ghost"
      onClick={handleCopy}
      type="button"
      aria-label={copied ? t.copied : `${t.copy} ${label ?? ''}`.trim()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '4px 8px',
        borderRadius: 6,
        fontSize: 11,
        fontWeight: 500,
        cursor: 'pointer', ...(copied && { borderColor: 'var(--green)', color: 'var(--green)' }), }}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      <span>{copied ? t.copied : t.copy}</span>
    </button>
  );
}
