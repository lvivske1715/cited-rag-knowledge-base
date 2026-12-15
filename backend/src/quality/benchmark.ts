import { RETRIEVAL_TOP_K } from '../constants/chat';
import type { RetrievedPassage } from '../retrieval/search';

export const SEARCH_MODES = ['vector', 'text', 'hybrid'] as const;
export type SearchMode = (typeof SEARCH_MODES)[number];

export type ModeRanks = Record<SearchMode, number | null>;

export interface ModeMetrics {
  hitAt1: number;
  hitAt3: number;
  hitAtK: number;
  mrr: number;
}

export interface CaseResult {
  caseId: string;
  question: string;
  documentId: string;
  documentTitle: string;
  heading: string | null;
  ranks: ModeRanks;
}

export interface Target {
  documentId: string;
  heading: string | null;
}

export function isRelevant(passage: RetrievedPassage, target: Target) {
  return (
    passage.documentId === target.documentId &&
    (target.heading === null || passage.heading === target.heading)
  );
}

export function firstRelevantRanks(candidates: RetrievedPassage[], target: Target): ModeRanks {
  const byRank = (key: 'vectorRank' | 'textRank') =>
    candidates.filter((c) => c[key] !== null).sort((a, b) => a[key]! - b[key]!);
  const orders: Record<SearchMode, RetrievedPassage[]> = {
    vector: byRank('vectorRank'),
    text: byRank('textRank'),
    hybrid: candidates,
  };

  return Object.fromEntries(
    SEARCH_MODES.map((mode) => {
      const index = orders[mode].findIndex((passage) => isRelevant(passage, target));

      return [mode, index === -1 ? null : index + 1];
    }),
  ) as ModeRanks;
}

export function summarize(
  ranks: ModeRanks[],
  k = RETRIEVAL_TOP_K,
): Record<SearchMode, ModeMetrics> {
  const share = (values: number[]) =>
    values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

  return Object.fromEntries(
    SEARCH_MODES.map((mode) => {
      const found = ranks.map((r) => r[mode]);
      const within = (cutoff: number) =>
        found.map((rank) => (rank !== null && rank <= cutoff ? 1 : 0));

      return [
        mode,
        {
          hitAt1: share(within(1)),
          hitAt3: share(within(3)),
          hitAtK: share(within(k)),
          mrr: share(found.map((rank) => (rank !== null && rank <= k ? 1 / rank : 0))),
        },
      ];
    }),
  ) as Record<SearchMode, ModeMetrics>;
}
