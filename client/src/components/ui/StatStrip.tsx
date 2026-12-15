import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';

export interface StatItem {
  label: string;
  value: ReactNode | number | undefined;
  note?: ReactNode;
  live?: boolean;
}

export function StatStrip({ items, className }: { items: StatItem[]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-2 border-y border-line lg:grid-cols-4', className)}>
      {items.map(({ label, value, note, live }, index) => (
        <div
          key={label}
          className={cn(
            'py-5 pr-4',
            index % 2 === 1 && 'border-l border-line pl-5',
            index >= 2 && 'border-t border-line lg:border-t-0',
            index === 2 && 'lg:border-l lg:pl-5',
          )}
        >
          <dt className="flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
            {live && <span className="size-1.5 animate-ink rounded-full bg-accent" />}
            {label}
          </dt>
          <dd className="mt-2 font-serif text-4xl tracking-tight">
            {value === undefined ? (
              <span className="inline-block h-8 w-12 animate-ink rounded bg-sunken align-middle" />
            ) : typeof value === 'number' ? (
              formatNumber(value)
            ) : (
              value
            )}
          </dd>
          {note && <p className="mt-1 text-xs text-muted">{note}</p>}
        </div>
      ))}
    </dl>
  );
}
