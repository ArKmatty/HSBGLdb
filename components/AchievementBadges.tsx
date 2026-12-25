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

  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.14em' }}>
            {t.achievements}
          </span>
          <span style={{
            fontSize: 11, fontWeight: 700, color: 'var(--accent)',
            background: 'var(--accent-dim)', padding: '2px 6px', borderRadius: 4,
          }}>
            {unlockedCount}/{achievements.length}
          </span>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, position: 'relative' }}>
        {achievements.map(a => (
          <div
            key={a.id}
            className={a.unlocked ? 'badge is-unlocked' : 'badge'}
            role="img"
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
                            cursor: a.unlocked ? 'default' : 'help',
              ['--badge' as string]: a.color,
              position: 'relative',
            }}
            onMouseEnter={() => setHoveredId(a.id)}
            onMouseLeave={() => setHoveredId(null)}
          >
            {!a.unlocked && <Lock size={10} style={{ opacity: 0.7 }} />}
            {a.icon}
            {a.label}

            {/* Tooltip for locked achievements */}
            {!a.unlocked && hoveredId === a.id && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 'calc(100% + 8px)',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  padding: '6px 10px',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-mid)',
                  borderRadius: 6,
                  fontSize: 11,
                  fontWeight: 500,
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                  zIndex: 10,
                  pointerEvents: 'none',
                }}
              >
                {a.hint}
                {/* Arrow */}
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: 0,
                    height: 0,
                    borderLeft: '5px solid transparent',
                    borderRight: '5px solid transparent',
                    borderTop: `5px solid var(--border-mid)`,
                  }}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
