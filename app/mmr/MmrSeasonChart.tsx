"use client";

import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { mmrTicks } from '@/lib/chartUtils';

export default function MmrSeasonChart({ points, locale }: Readonly<{ points: Array<{ day: string; mmr: number }>; locale: string }>) {
  // Days are UTC dates: formatting them in local time would shift them west of Greenwich
  const label = (day: unknown) => new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });

  const ticks = mmrTicks(points.map(p => p.mmr));

  return (
    <div className="mmr-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <XAxis dataKey="day" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} minTickGap={24} tickFormatter={label} />
          <YAxis domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v: number) => v.toLocaleString(locale)} />
          <Tooltip
            contentStyle={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-mid)', borderRadius: 8 }}
            cursor={{ stroke: 'var(--accent)', strokeDasharray: '4 4' }}
            labelFormatter={label}
            formatter={(value: unknown) => [(value as number).toLocaleString(locale), 'MMR']}
          />
          <Area type="linear" dataKey="mmr" stroke="var(--accent)" strokeWidth={2} fill="var(--accent-dim)" isAnimationActive={false} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
