"use client";

import { useMemo, useState } from 'react';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { pointsInRange } from '@/lib/stats';
import { ChartSkeleton } from '@/components/Skeleton';
import { useTranslations } from '@/lib/locale';
import { type TimeRange, formatXAxisDate, formatTooltipDate, RANGE_MS, uniqueTicks, mmrTicks } from '@/lib/chartUtils';

interface HistoryPoint {
  mmr: number;
  date: string;
  timestamp: number;
  fullDate?: string;
  isLive?: boolean;
}

interface MMRChartProps {
  historyData: HistoryPoint[];
  timeRange: TimeRange;
  locale: string;
  loadingHistory: boolean;
  height?: string;
}

export default function MMRChart({ historyData, timeRange, locale, loadingHistory, height = 'clamp(250px, 45vw, 400px)' }: MMRChartProps) {
  const [currentTime] = useState(() => Date.now());
  const t = useTranslations();

  const chartData = useMemo(() => {
    const cutoff = currentTime - RANGE_MS[timeRange];
    return pointsInRange(historyData, cutoff, currentTime);
  }, [historyData, timeRange, currentTime]);

  const xAxisTicks = useMemo(() => {
    const maxTicks = 6;
    const data = uniqueTicks(
      chartData.filter(d => !d.isLive).map(d => d.timestamp),
      ts => formatXAxisDate(ts, timeRange, locale),
    );
    if (data.length <= maxTicks) return data;
    const step = Math.ceil(data.length / maxTicks);
    const ticks: number[] = [];
    for (let i = 0; i < data.length; i += step) {
      ticks.push(data[i]);
    }
    if (ticks[ticks.length - 1] !== data[data.length - 1]) {
      ticks.push(data[data.length - 1]);
    }
    return ticks;
  }, [chartData, timeRange, locale]);

  const yTicks = mmrTicks(chartData.map(d => d.mmr));

  if (loadingHistory) {
    return <ChartSkeleton />;
  }

  if (chartData.length <= 1) {
    return (
      <div style={{ height: 'clamp(250px, 45vw, 400px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>{t.notEnoughChart}</p>
      </div>
    );
  }

  return (
    <div style={{ height, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
          <XAxis
            dataKey="timestamp"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            stroke="var(--text-muted)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            dy={10}
            fontWeight={500}
            tickFormatter={(ts: number) => formatXAxisDate(ts, timeRange, locale)}
            ticks={xAxisTicks}
          />
          <YAxis
            domain={[yTicks[0], yTicks[yTicks.length - 1]]}
            ticks={yTicks}
            stroke="var(--text-muted)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            dx={-8}
            fontWeight={500}
            tickFormatter={(val: number) => val.toLocaleString()}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border-mid)',
              borderRadius: 8,
              padding: '10px 14px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
            }}
            cursor={{ stroke: 'var(--accent)', strokeWidth: 1, strokeDasharray: '4 4' }}
            labelFormatter={(label: unknown) => formatTooltipDate(label as number, locale)}
            formatter={(value: unknown) => [(value as number).toLocaleString(), 'MMR']}
          />
          <Area
            type="linear"
            dataKey="mmr"
            stroke="var(--accent)"
            strokeWidth={2}
            fillOpacity={1}
            fill="var(--accent-dim)"
            isAnimationActive={false}
            connectNulls={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
