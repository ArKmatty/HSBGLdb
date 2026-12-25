"use client";

import { AlertCircle, SearchX, WifiOff, FileQuestion } from "lucide-react";

interface EmptyStateProps {
  type: "no-results" | "no-data" | "error" | "offline";
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({ type, title, description, action }: EmptyStateProps) {
  const icons = {
    "no-results": SearchX,
    "no-data": FileQuestion,
    "error": AlertCircle,
    "offline": WifiOff,
  };

  const Icon = icons[type];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 48,
        gap: 12,
        color: 'var(--text-muted)',
        textAlign: 'center',
      }}
    >
      <Icon size={32} style={{ marginBottom: 4 }} aria-hidden="true" />
      <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
        {title}
      </span>
      {description && (
        <span style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 280 }}>
          {description}
        </span>
      )}
      {action && (
        <button
          className="btn-outline"
          onClick={action.onClick}
          style={{
            marginTop: 8,
            padding: '8px 16px',
            borderRadius: 6,
            color: 'var(--text-primary)',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
