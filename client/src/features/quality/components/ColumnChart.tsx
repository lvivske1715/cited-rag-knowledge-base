'use client';

import { type ReactNode, useState } from 'react';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { niceMax } from './ChartParts';

export interface ColumnSeries {
  key: string;
  label: string;
  color: string;
}

export interface Column {
  key: string;
  label: string;
  values: Record<string, number>;
}

interface ColumnChartProps {
  columns: Column[];
  series: ColumnSeries[];
  xLabels: (column: Column, index: number) => ReactNode;
  labelPeak?: boolean;
  height?: number;
}

export function ColumnChart({
  columns,
  series,
  xLabels,
  labelPeak = false,
  height = 160,
}: ColumnChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const totals = columns.map((c) => series.reduce((sum, s) => sum + (c.values[s.key] ?? 0), 0));
  const peak = Math.max(...totals, 0);
  const max = niceMax(peak);
  const peakIndex = totals.indexOf(peak);
  const ticks = [0, max / 2, max];

  return (
    <div className="relative" onMouseLeave={() => setActive(null)}>
      <div className="relative ml-8" style={{ height }}>
        {ticks.map((tick) => (
          <div
            key={tick}
            className="absolute inset-x-0 border-t border-line"
            style={{ bottom: `${(tick / max) * 100}%` }}
          >
            <span className="absolute -top-2 -left-8 w-6 text-right font-mono text-[10px] text-muted tabular-nums">
              {formatNumber(tick)}
            </span>
          </div>
        ))}

        <div className="absolute inset-0 flex items-end gap-0.5">
          {columns.map((column, index) => {
            const total = totals[index]!;
            const visible = series.filter((s) => (column.values[s.key] ?? 0) > 0);

            return (
              <button
                key={column.key}
                type="button"
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                aria-label={`${column.label}: ${series
                  .map((s) => `${s.label} ${column.values[s.key] ?? 0}`)
                  .join(', ')}`}
                className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end focus:outline-none"
              >
                {labelPeak && index === peakIndex && total > 0 && (
                  <span className="mb-1 font-mono text-[10px] text-ink-soft tabular-nums">
                    {formatNumber(total)}
                  </span>
                )}
                <span
                  className={cn(
                    'flex w-full max-w-6 flex-col-reverse gap-0.5 transition-opacity',
                    active !== null && active !== index && 'opacity-55',
                  )}
                  style={{ height: `${(total / max) * 100}%` }}
                >
                  {visible.map((s, i) => (
                    <span
                      key={s.key}
                      className={cn(s.color, i === visible.length - 1 && 'rounded-t-[4px]')}
                      style={{ flexGrow: column.values[s.key], flexBasis: 0, minHeight: 1 }}
                    />
                  ))}
                </span>
                <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-accent opacity-0 group-focus-visible:opacity-100" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-2 ml-8 flex gap-0.5 font-mono text-[10px] text-muted">
        {columns.map((column, index) => (
          <span
            key={column.key}
            className="flex min-w-0 flex-1 justify-center overflow-visible whitespace-nowrap"
          >
            {xLabels(column, index)}
          </span>
        ))}
      </div>

      {active !== null && (
        <div
          role="status"
          className="pointer-events-none absolute -top-2 z-10 min-w-36 -translate-x-1/2 -translate-y-full animate-fade-in rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-sm"
          style={{
            left: `clamp(5rem, calc(2rem + (100% - 2rem) * ${(active + 0.5) / columns.length}), calc(100% - 5rem))`,
          }}
        >
          <p className="mb-1 text-ink-soft">{columns[active]!.label}</p>
          {series.map((s) => (
            <p key={s.key} className="flex items-center gap-2">
              <span aria-hidden="true" className={cn('h-0.5 w-3 rounded-full', s.color)} />
              <span className="font-medium tabular-nums">
                {formatNumber(columns[active]!.values[s.key] ?? 0)}
              </span>
              <span className="text-muted">{s.label}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
