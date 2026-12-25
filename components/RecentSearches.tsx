"use client";
import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Clock, X } from 'lucide-react';
import { useTranslations } from '@/lib/locale';
import { noRecent, readRecent, removeRecent, subscribeRecent } from '@/lib/recentSearches';

export default function RecentSearches({ onSelect }: { onSelect: () => void }) {
  const recent = useSyncExternalStore(subscribeRecent, readRecent, noRecent);
  const t = useTranslations();

  if (recent.length === 0) return null;

  return (
    <div style={{ marginTop: 16 }}>
      <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <Clock size={12} aria-hidden="true" />
        {t.recent}
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {recent.map(name => (
          <li key={name} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Link
              className="suggestion"
              prefetch={false}
              href={`/player/${encodeURIComponent(name)}`}
              onClick={onSelect}
              style={{ flex: 1, minWidth: 0, padding: '10px 8px', borderRadius: 6, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
              {name}
            </Link>
            <button className="btn-remove icon-btn" onClick={() => removeRecent(name)} aria-label={`${t.remove} ${name}`}>
              <X size={14} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
