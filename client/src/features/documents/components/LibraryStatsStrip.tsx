import type { LibraryStats } from '@/api';
import { StatStrip } from '@/components/ui/StatStrip';

interface LibraryStatsStripProps {
  stats: LibraryStats | undefined;
  className?: string;
}

export function LibraryStatsStrip({ stats, className }: LibraryStatsStripProps) {
  return (
    <StatStrip
      className={className}
      items={[
        { label: 'Documents', value: stats?.documents },
        { label: 'Indexed passages', value: stats?.chunks },
        { label: 'PDF pages', value: stats?.pages },
        {
          label: stats?.failed ? 'Indexing · failed' : 'Indexing now',
          value: stats
            ? stats.failed
              ? `${stats.inProgress} · ${stats.failed}`
              : stats.inProgress
            : undefined,
          live: Boolean(stats?.inProgress),
        },
      ]}
    />
  );
}
