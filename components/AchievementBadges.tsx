"use client";

import { Trophy, Zap, Flame, Target, Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslations } from '@/lib/locale';

interface Achievement {
  id: string;
  label: string;
  icon: ReactNode;
  color: string;
  unlocked: boolean;
  hint?: string;
}

interface AchievementBadgesProps {
  currentRank: number;
  gamesPlayed: number;
  gain7d: number;
}

export default function AchievementBadges({ currentRank, gamesPlayed, gain7d }: AchievementBadgesProps) {
  const t = useTranslations();
  const achievements: Achievement[] = [
    {
      id: 'top-100',
      label: 'Top 100',
      icon: <Trophy size={16} />,
      color: 'var(--green)',
      unlocked: currentRank <= 100 && currentRank > 0,
      hint: t.top100,
    },
    {
      id: 'top-10',
      label: 'Top 10',
      icon: <Flame size={16} />,
      color: 'var(--red)',
      unlocked: currentRank <= 10 && currentRank > 0,
      hint: t.top10,
    },
    {
      id: 'hot-streak',
      label: t.hotStreak,
      icon: <Zap size={16} />,
      color: 'var(--red)',
      unlocked: gain7d >= 100,
      hint: t.streak,
    },
    {
      id: 'veteran',
      label: t.veteran,
      icon: <Target size={16} />,
      color: 'var(--text-secondary)',
      unlocked: gamesPlayed >= 50,
      hint: t.veteranHint,
    },
  ];

  const unlockedCount = achievements.filter(a => a.unlocked).length;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const hovered = achievements.find(a => a.id === hoveredId);

  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', }}>
            {t.achievements}
          </span>
          <span style={{
            fontSize: 11, fontWeight: 600, color: 'var(--accent)',
            background: 'var(--accent-dim)', padding: '2px 6px', borderRadius: 4,
          }}>
            {unlockedCount}/{achievements.length}
          </span>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, position: 'relative' }}>
        {achievements.map(a => (
          <button
            type="button"
            key={a.id}
            className={a.unlocked ? 'badge is-unlocked' : 'badge'}
            aria-label={`${a.label}: ${a.unlocked ? t.unlocked : t.locked} - ${a.hint}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 10px',
              borderRadius: 6,
              border: `1px solid ${a.unlocked ? a.color : 'var(--border-dim)'}`,
              background: 'var(--bg-elevated)',
              color: a.unlocked ? a.color : 'var(--text-muted)',
              fontSize: 11,
              fontWeight: 600,
              fontFamily: 'inherit',
              cursor: a.unlocked ? 'default' : 'help',
              ['--badge' as string]: a.color,
            }}
            onMouseEnter={() => setHoveredId(a.id)}
            onMouseLeave={() => setHoveredId(null)}
            onFocus={() => setHoveredId(a.id)}
            onBlur={() => setHoveredId(null)}
            onClick={() => setHoveredId(a.id)}
          >
            {!a.unlocked && <Lock size={10} style={{ opacity: 0.7 }} />}
            {a.icon}
            {a.label}

          </button>
        ))}
        {/* One hint under the row, so it never leaves a narrow screen */}
        {hovered && !hovered.unlocked && (
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% + 6px)',
              left: 0,
              maxWidth: '100%',
              padding: '6px 10px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-mid)',
              borderRadius: 6,
              fontSize: 11,
              fontWeight: 500,
              color: 'var(--text-secondary)',
              boxShadow: 'var(--shadow-md)',
              zIndex: 10,
              pointerEvents: 'none',
            }}
          >
            {hovered.hint}
          </div>
        )}
      </div>
    </div>
  );
}
