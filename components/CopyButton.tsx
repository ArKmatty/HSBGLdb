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
      className="btn-ghost action-btn"
      onClick={handleCopy}
      type="button"
      aria-label={copied ? t.copied : `${t.copy} ${label ?? ''}`.trim()}
      style={copied ? { borderColor: 'var(--green)', color: 'var(--green)' } : undefined}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span>{copied ? t.copied : `${t.copy} ${(label ?? '').toLowerCase()}`.trim()}</span>
    </button>
  );
}
