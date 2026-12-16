'use client';

import Link from 'next/link';
import { type QualityOverview, type QualityPeriod, useQualityOverview } from '@/api';
import { StatStrip } from '@/components/ui/StatStrip';
import { documentHref, Links } from '@/config/paths';
import { cn } from '@/lib/cn';
import { formatDuration, formatNumber, plural } from '@/lib/format';
import { formatPercent, PERIODS, shortDate } from '../utils/quality';
import { ChartTitle, Legend, SectionHeading, TableView } from './ChartParts';
import { ColumnChart } from './ColumnChart';

const STATUS_SERIES = [
  { key: 'answered', label: 'Answered with citations', color: 'bg-chart-1' },
  { key: 'notFound', label: 'Not in the documents', color: 'bg-chart-2' },
  { key: 'incomplete', label: 'Stopped or failed', color: 'bg-chart-3' },
];

function PeriodFilter({
  value,
  onChange,
}: {
  value: QualityPeriod;
  onChange: (days: QualityPeriod) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Period"
      className="flex rounded-full border border-line-strong p-0.5"
    >
      {PERIODS.map((days) => (
        <button
          key={days}
          type="button"
          role="radio"
          aria-checked={value === days}
          onClick={() => onChange(days)}
          className={cn(
            'rounded-full px-3 py-1 text-xs transition-colors',
            value === days ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink',
          )}
        >
          {days} days
        </button>
      ))}
    </div>
  );
}

function DailyAnswers({ overview }: { overview: QualityOverview }) {
  const { daily, days } = overview;
  const step = days === 7 ? 1 : days === 30 ? 7 : 15;

  return (
    <div>
      <ChartTitle title="Questions per day" caption="Every question asked, by how it ended." />
      <div className="mb-4">
        <Legend items={STATUS_SERIES.map(({ label, color }) => ({ label, swatch: color }))} />
      </div>
      <ColumnChart
        columns={daily.map((day) => ({
          key: day.date,
          label: shortDate(day.date),
          values: { answered: day.answered, notFound: day.notFound, incomplete: day.incomplete },
        }))}
        series={STATUS_SERIES}
        xLabels={(column, index) => ((daily.length - 1 - index) % step === 0 ? column.label : '')}
      />
      <TableView
        caption="Questions per day"
        head={['Day', 'Answered', 'Not in documents', 'Stopped or failed']}
        rows={daily.map((d) => [shortDate(d.date), d.answered, d.notFound, d.incomplete])}
      />
    </div>
  );
}

function CitedRanks({ overview }: { overview: QualityOverview }) {
  const { citedRanks } = overview;
  const total = citedRanks.reduce((sum, { citations }) => sum + citations, 0);
  const topThree = citedRanks.slice(0, 3).reduce((sum, { citations }) => sum + citations, 0);

  return (
    <div>
      <ChartTitle
        title="Where cited passages ranked"
        caption={
          total > 0
            ? `${formatPercent(topThree / total)} of citations come from the top 3 of the ${citedRanks.length} passages retrieved.`
            : 'Which of the retrieved passages answers actually cite.'
        }
      />
      <ColumnChart
        columns={citedRanks.map(({ rank, citations }) => ({
          key: String(rank),
          label: `Rank ${rank}`,
          values: { citations },
        }))}
        series={[{ key: 'citations', label: 'citations', color: 'bg-chart-1' }]}
        xLabels={(column) => column.key}
        labelPeak
        height={128}
      />
      <p className="mt-1 ml-8 font-mono text-[10px] text-muted">Search rank of the passage</p>
      <TableView
        caption="Citations by search rank"
        head={['Rank', 'Citations']}
        rows={citedRanks.map(({ rank, citations }) => [rank, citations])}
      />
    </div>
  );
}

function TopDocuments({ overview }: { overview: QualityOverview }) {
  const { topDocuments } = overview;
  const max = Math.max(...topDocuments.map(({ citations }) => citations), 1);

  return (
    <div>
      <ChartTitle title="Most cited documents" caption="Citations in answers this period." />
      {topDocuments.length === 0 ? (
        <p className="text-sm text-muted">No citations yet.</p>
      ) : (
        <ol className="space-y-3">
          {topDocuments.map((doc) => (
            <li
              key={doc.documentId}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto]"
            >
              {doc.available ? (
                <Link
                  href={documentHref(doc.documentId)}
                  className="truncate text-sm hover:text-accent hover:underline"
                >
                  {doc.title}
                </Link>
              ) : (
                <span className="truncate text-sm text-muted" title="Deleted since">
                  {doc.title}
                </span>
              )}
              <span className="col-span-2 row-start-2 h-2 rounded-full bg-sunken sm:col-span-1 sm:row-start-auto">
                <span
                  className="block h-full rounded-full bg-chart-1"
                  style={{ width: `${(doc.citations / max) * 100}%` }}
                />
              </span>
              <span className="text-right font-mono text-xs tabular-nums">
                {formatNumber(doc.citations)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function AnswerMetrics({
  days,
  onDaysChange,
}: {
  days: QualityPeriod;
  onDaysChange: (days: QualityPeriod) => void;
}) {
  const { data, isPending, isError, isPlaceholderData } = useQualityOverview(days);
  const totals = data?.totals;
  const finished = totals ? totals.answered + totals.notFound : 0;

  return (
    <section aria-labelledby="answers-heading" className="animate-rise">
      <SectionHeading
        id="answers-heading"
        kicker="Live · from real questions"
        title="How answers are going"
        description="Totals across everyone in your organization. Conversations stay private, so no question text is shown here."
        action={<PeriodFilter value={days} onChange={onDaysChange} />}
      />

      {isError ? (
        <p className="text-sm text-danger">Couldn’t load answer metrics.</p>
      ) : (
        <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')}>
          <StatStrip
            items={[
              {
                label: 'Questions asked',
                value: totals?.questions,
                note: totals && `in the last ${days} days`,
              },
              {
                label: 'Answered with citations',
                value:
                  totals &&
                  (totals.questions ? formatPercent(totals.answered / totals.questions) : '—'),
                note:
                  totals && `${plural(totals.notFound, 'question')} not covered by the documents`,
              },
              {
                label: 'Citations dropped',
                value: totals?.rejectedCitations,
                note:
                  totals &&
                  `failed verification, of ${plural(totals.citations + totals.rejectedCitations, 'citation')}`,
              },
              {
                label: 'Median answer time',
                value: totals && formatDuration(totals.latencyP50),
                note:
                  totals && finished > 0 && `90th percentile ${formatDuration(totals.latencyP90)}`,
              },
            ]}
          />

          {data &&
            !isPending &&
            (data.totals.questions === 0 ? (
              <div className="mt-8 border-l-2 border-line-strong pl-5">
                <p className="font-serif text-lg">No questions in the last {days} days.</p>
                <p className="mt-1 text-sm text-ink-soft">
                  Charts fill in as people{' '}
                  <Link href={Links.chat.index} className="text-accent hover:underline">
                    ask questions
                  </Link>
                  .
                </p>
              </div>
            ) : (
              <div className="mt-10 grid gap-12 lg:grid-cols-2">
                <div className="lg:col-span-2">
                  <DailyAnswers overview={data} />
                </div>
                <CitedRanks overview={data} />
                <TopDocuments overview={data} />
              </div>
            ))}
        </div>
      )}
    </section>
  );
}
