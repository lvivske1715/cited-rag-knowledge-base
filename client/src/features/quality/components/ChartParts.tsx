import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function SectionHeading({
  id,
  kicker,
  title,
  description,
  action,
}: {
  id?: string;
  kicker: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-3">
      <div className="max-w-2xl">
        <p className="font-mono text-[10px] tracking-[0.12em] text-muted uppercase">{kicker}</p>
        <h2 id={id} className="mt-1 font-serif text-3xl tracking-tight">
          {title}
        </h2>
        {description && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function ChartTitle({ title, caption }: { title: string; caption?: ReactNode }) {
  return (
    <div className="mb-4">
      <h3 className="font-serif text-xl tracking-tight">{title}</h3>
      {caption && <p className="mt-1 text-sm text-ink-soft">{caption}</p>}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; swatch: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
      {items.map(({ label, swatch }) => (
        <li key={label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('size-2.5 rounded-[2px]', swatch)} />
          {label}
        </li>
      ))}
    </ul>
  );
}

export function TableView({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: (string | number)[][];
}) {
  return (
    <details className="group mt-3">
      <summary className="cursor-pointer list-none font-mono text-[10px] tracking-[0.12em] text-muted uppercase hover:text-ink">
        <span className="group-open:hidden">Show as table</span>
        <span className="hidden group-open:inline">Hide table</span>
      </summary>
      <div className="mt-2 max-h-72 overflow-auto rounded-md border border-line">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-sunken">
            <tr>
              {head.map((cell, i) => (
                <th
                  key={cell}
                  scope="col"
                  className={cn('px-3 py-2 font-medium text-ink-soft', i > 0 && 'text-right')}
                >
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={String(row[0])}>
                {row.map((cell, i) => (
                  <td key={i} className={cn('px-3 py-1.5', i > 0 && 'text-right tabular-nums')}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function niceMax(value: number) {
  if (value <= 4) {
    return 4;
  }

  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => value / s <= 4)!;

  return Math.ceil(value / step) * step;
}
