export type SearchMode = 'vector' | 'text' | 'hybrid';

export type QualityPeriod = 7 | 30 | 90;

export interface QualityOverview {
  days: QualityPeriod;
  totals: {
    questions: number;
    answered: number;
    notFound: number;
    incomplete: number;
    citations: number;
    rejectedCitations: number;
    latencyP50: number | null;
    latencyP90: number | null;
    avgPassages: number | null;
  };
  daily: { date: string; answered: number; notFound: number; incomplete: number }[];
  citedRanks: { rank: number; citations: number }[];
  topDocuments: {
    documentId: string;
    title: string;
    citations: number;
    answers: number;
    available: boolean;
  }[];
}

export interface ModeMetrics {
  hitAt1: number;
  hitAt3: number;
  hitAtK: number;
  mrr: number;
}

export interface EvaluationCase {
  id: string;
  question: string;
  documentId: string;
  documentTitle: string;
  heading: string | null;
  createdAt: string;
}

export interface EvaluationCaseResult {
  caseId: string;
  question: string;
  documentId: string;
  documentTitle: string;
  heading: string | null;
  ranks: Record<SearchMode, number | null>;
}

export interface EvaluationRun {
  id: string;
  embeddingModel: string;
  k: number;
  caseCount: number;
  metrics: Record<SearchMode, ModeMetrics>;
  durationMs: number;
  createdBy: string | null;
  createdAt: string;
}

export interface EvaluationResponse {
  cases: EvaluationCase[];
  latestRun: (EvaluationRun & { results: EvaluationCaseResult[]; stale: boolean }) | null;
  runs: EvaluationRun[];
}

export interface EvaluationCaseInput {
  question: string;
  documentId: string;
  heading?: string | null;
}
