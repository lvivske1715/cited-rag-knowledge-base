import { QueryTypes, type Transaction } from 'sequelize';
import { RETRIEVAL_TOP_K } from '../constants/chat';
import { getEmbedder } from '../ingestion/embeddings';
import { Document, EvaluationCase, EvaluationRun, sequelize, type User } from '../models';
import {
  type CaseResult,
  firstRelevantRanks,
  type ModeMetrics,
  type SearchMode,
  summarize,
} from '../quality/benchmark';
import { rankCandidates } from '../retrieval/search';
import { HttpError } from '../utils/HttpError';
import { withTenant } from '../utils/withTenant';

const RUN_HISTORY = 10;

export interface PublicEvaluationCase {
  id: string;
  question: string;
  documentId: string;
  documentTitle: string;
  heading: string | null;
  createdAt: Date;
}

export interface PublicEvaluationRun {
  id: string;
  embeddingModel: string;
  k: number;
  caseCount: number;
  metrics: Record<SearchMode, ModeMetrics>;
  durationMs: number;
  createdBy: string | null;
  createdAt: Date;
}

function toPublicCase(evaluationCase: EvaluationCase): PublicEvaluationCase {
  return {
    id: evaluationCase.id,
    question: evaluationCase.question,
    documentId: evaluationCase.documentId,
    documentTitle: evaluationCase.document?.title ?? '',
    heading: evaluationCase.heading,
    createdAt: evaluationCase.createdAt,
  };
}

function toPublicRun(run: EvaluationRun): PublicEvaluationRun {
  return {
    id: run.id,
    embeddingModel: run.embeddingModel,
    k: run.k,
    caseCount: run.caseCount,
    metrics: run.metrics,
    durationMs: run.durationMs,
    createdBy: run.createdBy?.name ?? null,
    createdAt: run.createdAt,
  };
}

function loadCases(organizationId: string, transaction: Transaction) {
  return EvaluationCase.findAll({
    where: { organizationId },
    include: [{ association: 'document', attributes: ['id', 'title'] }],
    order: [
      ['createdAt', 'ASC'],
      ['id', 'ASC'],
    ],
    transaction,
  });
}

export function getEvaluation(organizationId: string) {
  return withTenant(organizationId, async (transaction) => {
    const cases = await loadCases(organizationId, transaction);
    const runs = await EvaluationRun.findAll({
      where: { organizationId },
      include: [{ association: 'createdBy', attributes: ['id', 'name'] }],
      order: [['createdAt', 'DESC']],
      limit: RUN_HISTORY,
      transaction,
    });
    const latest = runs[0];
    const caseIds = new Set(cases.map(({ id }) => id));
    const stale =
      !latest ||
      latest.results.length !== cases.length ||
      latest.results.some(({ caseId }) => !caseIds.has(caseId));

    return {
      cases: cases.map(toPublicCase),
      latestRun: latest ? { ...toPublicRun(latest), results: latest.results, stale } : null,
      runs: runs.map(toPublicRun),
    };
  });
}

export async function runEvaluation(user: User) {
  const organizationId = user.organizationId;
  const startedAt = Date.now();
  const cases = await withTenant(organizationId, (transaction) =>
    loadCases(organizationId, transaction),
  );

  if (cases.length === 0) {
    throw new HttpError(400, 'Add at least one golden question first', 'NO_EVALUATION_CASES');
  }

  const results: CaseResult[] = [];

  for (const evaluationCase of cases) {
    const candidates = await rankCandidates(organizationId, evaluationCase.question);

    results.push({
      caseId: evaluationCase.id,
      question: evaluationCase.question,
      documentId: evaluationCase.documentId,
      documentTitle: evaluationCase.document?.title ?? '',
      heading: evaluationCase.heading,
      ranks: firstRelevantRanks(candidates, evaluationCase),
    });
  }

  const run = await withTenant(organizationId, (transaction) =>
    EvaluationRun.create(
      {
        organizationId,
        createdById: user.id,
        embeddingModel: getEmbedder().model,
        k: RETRIEVAL_TOP_K,
        caseCount: results.length,
        metrics: summarize(results.map(({ ranks }) => ranks)),
        results,
        durationMs: Date.now() - startedAt,
      },
      { transaction },
    ),
  );

  run.createdBy = user;

  return { ...toPublicRun(run), results, stale: false };
}

export interface CaseInput {
  question: string;
  documentId: string;
  heading?: string | null;
}

export function addCase(user: User, input: CaseInput) {
  return withTenant(user.organizationId, async (transaction) => {
    const document = await Document.findOne({
      where: { id: input.documentId, organizationId: user.organizationId, status: 'ready' },
      attributes: ['id', 'title'],
      transaction,
    });

    if (!document) {
      throw new HttpError(
        404,
        'Choose an indexed document from your library',
        'DOCUMENT_NOT_FOUND',
      );
    }

    const created = await EvaluationCase.create(
      {
        organizationId: user.organizationId,
        createdById: user.id,
        question: input.question,
        documentId: document.id,
        heading: input.heading || null,
      },
      { transaction },
    );

    created.document = document;

    return toPublicCase(created);
  });
}

export function deleteCase(user: User, id: string) {
  return withTenant(user.organizationId, async (transaction) => {
    const deleted = await EvaluationCase.destroy({
      where: { id, organizationId: user.organizationId },
      transaction,
    });

    if (deleted === 0) {
      throw new HttpError(404, 'Golden question not found', 'EVALUATION_CASE_NOT_FOUND');
    }
  });
}

function inPeriod(alias: string) {
  return `${alias}.organization_id = $1 AND ${alias}.role = 'assistant'
    AND ${alias}.created_at >= date_trunc('day', now()) - make_interval(days => $2 - 1)`;
}

export async function getOverview(organizationId: string, days: number) {
  return withTenant(organizationId, async (transaction) => {
    const query = <T extends object>(sql: string) =>
      sequelize.query<T>(sql, {
        bind: [organizationId, days],
        type: QueryTypes.SELECT,
        transaction,
      });

    const [totals] = await query<{
      questions: number;
      answered: number;
      notFound: number;
      incomplete: number;
      citations: number;
      rejectedCitations: number;
      latencyP50: number | null;
      latencyP90: number | null;
      avgPassages: number | null;
    }>(`
      SELECT
        count(*)::int AS questions,
        count(*) FILTER (WHERE status = 'answered')::int AS answered,
        count(*) FILTER (WHERE status = 'not_found')::int AS "notFound",
        count(*) FILTER (WHERE status IN ('failed', 'stopped'))::int AS incomplete,
        coalesce(sum(jsonb_array_length(coalesce(citations, '[]'))), 0)::int AS citations,
        coalesce(sum(rejected_citations), 0)::int AS "rejectedCitations",
        percentile_cont(0.5) WITHIN GROUP (ORDER BY latency_ms)
          FILTER (WHERE status IN ('answered', 'not_found'))::float AS "latencyP50",
        percentile_cont(0.9) WITHIN GROUP (ORDER BY latency_ms)
          FILTER (WHERE status IN ('answered', 'not_found'))::float AS "latencyP90",
        avg(jsonb_array_length(retrieval)) FILTER (WHERE retrieval IS NOT NULL)::float
          AS "avgPassages"
      FROM chat_messages m
      WHERE ${inPeriod('m')}
    `);

    const daily = await query<{
      date: string;
      answered: number;
      notFound: number;
      incomplete: number;
    }>(`
      SELECT
        to_char(day, 'YYYY-MM-DD') AS date,
        count(m.id) FILTER (WHERE m.status = 'answered')::int AS answered,
        count(m.id) FILTER (WHERE m.status = 'not_found')::int AS "notFound",
        count(m.id) FILTER (WHERE m.status IN ('failed', 'stopped'))::int AS incomplete
      FROM generate_series(
        date_trunc('day', now()) - make_interval(days => $2 - 1),
        date_trunc('day', now()),
        interval '1 day'
      ) AS day
      LEFT JOIN chat_messages m
        ON m.organization_id = $1 AND m.role = 'assistant' AND date_trunc('day', m.created_at) = day
      GROUP BY day
      ORDER BY day
    `);

    const citedRanks = await query<{ rank: number; citations: number }>(`
      SELECT r.ordinality::int AS rank, count(*)::int AS citations
      FROM chat_messages m
      CROSS JOIN LATERAL jsonb_array_elements(m.retrieval) WITH ORDINALITY AS r(passage, ordinality)
      WHERE ${inPeriod('m')}
        AND m.status = 'answered'
        AND EXISTS (
          SELECT 1 FROM jsonb_array_elements(m.citations) c
          WHERE c->>'chunkId' = r.passage->>'chunkId'
        )
      GROUP BY 1
      ORDER BY 1
    `);

    const topDocuments = await query<{
      documentId: string;
      title: string;
      citations: number;
      answers: number;
      available: boolean;
    }>(`
      SELECT
        c->>'documentId' AS "documentId",
        coalesce(max(d.title), max(c->>'documentTitle')) AS title,
        count(*)::int AS citations,
        count(DISTINCT m.id)::int AS answers,
        bool_or(d.id IS NOT NULL) AS available
      FROM chat_messages m
      CROSS JOIN LATERAL jsonb_array_elements(m.citations) c
      LEFT JOIN documents d ON d.id = (c->>'documentId')::uuid
      WHERE ${inPeriod('m')}
        AND m.status = 'answered'
      GROUP BY 1
      ORDER BY citations DESC, title
      LIMIT 5
    `);

    const byRank = new Map(citedRanks.map(({ rank, citations }) => [rank, citations]));

    return {
      days,
      totals: totals!,
      daily,
      citedRanks: Array.from({ length: RETRIEVAL_TOP_K }, (_, i) => ({
        rank: i + 1,
        citations: byRank.get(i + 1) ?? 0,
      })),
      topDocuments,
    };
  });
}
