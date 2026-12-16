'use client';

import { AlertTriangle, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  type EvaluationCase,
  type EvaluationResponse,
  type SearchMode,
  useDeleteEvaluationCase,
  useEvaluation,
  useRunEvaluation,
} from '@/api';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { formatDate, formatDuration, plural } from '@/lib/format';
import { getErrorMessage } from '@/lib/getErrorMessage';
import { describeEmbeddingModel } from '@/features/documents/utils/documents';
import { formatMetric, METRIC_ROWS, MODE_LABELS } from '../utils/quality';
import { SectionHeading } from './ChartParts';
import { AddQuestionForm } from './AddQuestionForm';

const MODES: SearchMode[] = ['vector', 'text', 'hybrid'];

type LatestRun = NonNullable<EvaluationResponse['latestRun']>;

function MetricsTable({ run }: { run: LatestRun }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <caption className="sr-only">Retrieval metrics by search mode</caption>
        <thead>
          <tr className="border-b border-ink font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
            <th scope="col" className="py-2 pr-4 font-normal">
              Metric
            </th>
            {MODES.map((mode) => (
              <th key={mode} scope="col" className="px-2 py-2 text-right font-normal sm:px-3">
                {MODE_LABELS[mode]}
                {mode === 'hybrid' && (
                  <span className="mt-0.5 block text-[9px] tracking-normal normal-case">
                    used for answers
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {METRIC_ROWS.map(({ key, label, description }) => {
            const best = Math.max(...MODES.map((mode) => run.metrics[mode][key]));

            return (
              <tr key={key}>
                <th scope="row" className="py-3 pr-4 font-normal">
                  <span className="font-mono text-sm">{label(run.k)}</span>
                  <span className="ml-2 hidden text-xs text-muted sm:inline">
                    {description(run.k)}
                  </span>
                </th>
                {MODES.map((mode) => {
                  const value = run.metrics[mode][key];
                  const isBest = value === best;

                  return (
                    <td
                      key={mode}
                      className={cn(
                        'px-2 py-3 text-right font-serif text-xl tabular-nums sm:px-3 sm:text-2xl',
                        mode === 'hybrid' && 'bg-accent-soft/50',
                        isBest ? 'text-ink' : 'text-ink-soft',
                      )}
                    >
                      {isBest && <span className="sr-only">Best: </span>}
                      <span className={cn(isBest && 'marker')}>{formatMetric(key, value)}</span>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">
        <span className="marker">Highlighted</span> values are the best in their row.
      </p>
    </div>
  );
}

function RankCell({ rank, k }: { rank: number | null; k: number }) {
  if (rank === null || rank > k) {
    return (
      <td className="px-2 py-2.5 text-right sm:px-3 font-mono text-xs text-muted">
        {rank === null ? 'missed' : `${rank}`}
      </td>
    );
  }

  return (
    <td
      className={cn(
        'px-2 py-2.5 text-right sm:px-3 font-mono text-sm tabular-nums',
        rank === 1 ? 'font-semibold text-ink' : 'text-ink-soft',
      )}
    >
      {rank}
    </td>
  );
}

function QuestionsTable({
  cases,
  run,
  canManage,
}: {
  cases: EvaluationCase[];
  run: LatestRun | null;
  canManage: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const remove = useDeleteEvaluationCase();
  const results = new Map(run?.results.map((result) => [result.caseId, result]));
  const k = run?.k ?? 8;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="font-serif text-xl tracking-tight">Golden questions</h3>
          <p className="mt-1 text-sm text-ink-soft">
            Each names the document and section that should answer it. The numbers are the rank of
            the first passage from that section; past {k}, answers never see it.
          </p>
        </div>
        {canManage && !adding && (
          <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
            <Plus className="size-3.5" />
            Add question
          </Button>
        )}
      </div>

      {adding && (
        <div className="mt-4">
          <AddQuestionForm onDone={() => setAdding(false)} />
        </div>
      )}

      {cases.length === 0 ? (
        <p className="mt-3 border-t border-line py-6 text-sm text-muted">
          No golden questions yet.{' '}
          {canManage ? 'Add a few questions your team really asks.' : 'Ask an admin to add some.'}
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Rank of the expected section for each golden question
            </caption>
            <thead>
              <tr className="border-b border-ink font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
                <th scope="col" className="py-2 pr-4 font-normal">
                  Question · expected source
                </th>
                {MODES.map((mode) => (
                  <th key={mode} scope="col" className="px-2 py-2 text-right font-normal sm:px-3">
                    {MODE_LABELS[mode]}
                  </th>
                ))}
                {canManage && (
                  <th scope="col" className="w-10">
                    <span className="sr-only">Remove</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cases.map((item) => {
                const result = results.get(item.id);

                return (
                  <tr key={item.id} className="group">
                    <th scope="row" className="py-2.5 pr-4 font-normal">
                      <span className="block">{item.question}</span>
                      <span className="block text-xs text-muted">
                        {item.documentTitle}
                        {item.heading ? ` · ${item.heading}` : ' · any section'}
                      </span>
                    </th>
                    {result ? (
                      MODES.map((mode) => <RankCell key={mode} rank={result.ranks[mode]} k={k} />)
                    ) : (
                      <td
                        colSpan={MODES.length}
                        className="px-2 py-2.5 text-right sm:px-3 font-mono text-xs text-muted"
                      >
                        not scored yet
                      </td>
                    )}
                    {canManage && (
                      <td className="text-right">
                        <button
                          type="button"
                          aria-label={`Remove “${item.question}”`}
                          disabled={remove.isPending}
                          onClick={() =>
                            remove.mutate(item.id, {
                              onError: (error) => toast.error(getErrorMessage(error)),
                            })
                          }
                          className="grid size-8 place-items-center rounded-full text-muted opacity-0 transition group-hover:opacity-100 hover:bg-sunken hover:text-danger focus-visible:opacity-100"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function Benchmark({ isAdmin }: { isAdmin: boolean }) {
  const { data, isPending, isError } = useEvaluation();
  const run = useRunEvaluation();
  const latest = data?.latestRun ?? null;

  const runButton = isAdmin && (
    <Button
      variant="accent"
      size="sm"
      loading={run.isPending}
      disabled={!data?.cases.length}
      onClick={() =>
        run.mutate(undefined, {
          onSuccess: () => toast.success('Benchmark finished'),
          onError: (error) => toast.error(getErrorMessage(error)),
        })
      }
    >
      {!run.isPending && <Play className="size-3.5" />}
      {latest ? 'Run again' : 'Run benchmark'}
    </Button>
  );

  return (
    <section aria-labelledby="benchmark-heading" className="animate-rise">
      <SectionHeading
        id="benchmark-heading"
        kicker="Benchmark · labelled questions"
        title="How well search finds the right passage"
        description="Each golden question is searched three ways: by meaning (vector), by words (full-text), and by both combined (hybrid, what answers use). A search scores when a passage from the expected section ranks high."
        action={runButton}
      />

      {isError ? (
        <p className="text-sm text-danger">Couldn’t load the benchmark.</p>
      ) : isPending ? (
        <div className="h-48 animate-ink rounded-lg bg-sunken" />
      ) : (
        <div className="space-y-12">
          {latest ? (
            <div className="space-y-10">
              <div>
                <p className="mb-4 font-mono text-[11px] text-muted">
                  {plural(latest.caseCount, 'golden question')} ·{' '}
                  {describeEmbeddingModel(latest.embeddingModel) ?? latest.embeddingModel} · run{' '}
                  {formatDate(latest.createdAt)}
                  {latest.createdBy ? ` by ${latest.createdBy}` : ''} ·{' '}
                  {formatDuration(latest.durationMs)}
                </p>
                {latest.stale && (
                  <p className="mb-4 flex items-center gap-2 rounded-md border border-line-strong bg-sunken px-3 py-2 text-sm text-ink-soft">
                    <AlertTriangle className="size-4 shrink-0" />
                    The golden questions changed since this run.
                    {isAdmin ? ' Run it again to score them.' : ''}
                  </p>
                )}
                <MetricsTable run={latest} />
              </div>
            </div>
          ) : (
            <p className="border-l-2 border-line-strong pl-5 text-ink-soft">
              No benchmark has run yet.
              {isAdmin && data.cases.length > 0 ? ' Run it to score the golden questions.' : ''}
            </p>
          )}

          {data.runs.length > 1 && (
            <div>
              <h3 className="font-serif text-xl tracking-tight">Earlier runs</h3>
              <ol className="mt-3 divide-y divide-line border-t border-line text-sm">
                {data.runs.slice(1).map((past) => (
                  <li key={past.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2">
                    <span className="font-mono text-xs text-muted">
                      {formatDate(past.createdAt)}
                    </span>
                    <span className="text-ink-soft">
                      {describeEmbeddingModel(past.embeddingModel) ?? past.embeddingModel}
                    </span>
                    <span className="ml-auto font-mono text-xs">
                      hybrid Hit@{past.k} {formatMetric('hitAtK', past.metrics.hybrid.hitAtK)} · MRR{' '}
                      {formatMetric('mrr', past.metrics.hybrid.mrr)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <QuestionsTable cases={data.cases} run={latest} canManage={isAdmin} />
        </div>
      )}
    </section>
  );
}
