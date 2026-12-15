import type { RetrievedPassage } from '../retrieval/search';

export interface SourcePassage extends RetrievedPassage {
  blocks: string[];
}

export interface RawCitation {
  searchResultIndex: number;
  startBlockIndex: number;
  endBlockIndex: number;
  citedText: string;
}

export interface Citation {
  n: number;
  chunkId: string;
  documentId: string;
  documentTitle: string;
  heading: string | null;
  pageStart: number | null;
  pageEnd: number | null;
  quotes: string[];
}

export interface AnswerSegment {
  text: string;
  citations: number[];
}

export interface RetrievalTrace {
  chunkId: string;
  documentId: string;
  score: number;
  similarity: number | null;
  vectorRank: number | null;
  textRank: number | null;
}

export interface HistoryTurn {
  question: string;
  answer: string;
}

export type AnswerEvent =
  { type: 'block' } | { type: 'text'; text: string } | { type: 'citation'; citation: RawCitation };

export interface AnswerInput {
  question: string;
  history: HistoryTurn[];
  passages: SourcePassage[];
  organizationName: string;
  signal: AbortSignal;
}

export interface AnswerOutcome {
  model: string;
  refused: boolean;
}

export interface Answerer {
  readonly provider: 'anthropic' | 'extractive';
  readonly model: string;
  answer(input: AnswerInput): AsyncGenerator<AnswerEvent, AnswerOutcome>;
}
