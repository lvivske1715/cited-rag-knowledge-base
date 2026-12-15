import { describe, expect, it } from 'vitest';
import { firstRelevantRanks, summarize } from '../src/quality/benchmark';
import type { RetrievedPassage } from '../src/retrieval/search';

function candidate(
  id: string,
  documentId: string,
  heading: string | null,
  vectorRank: number | null,
  textRank: number | null,
): RetrievedPassage {
  return {
    chunkId: id,
    documentId,
    documentTitle: documentId,
    fileType: 'md',
    chunkIndex: 0,
    heading,
    content: '',
    pageStart: null,
    pageEnd: null,
    score: 0,
    similarity: null,
    vectorRank,
    textRank,
  };
}

// In fused (hybrid) order, as the search query returns them.
const candidates = [
  candidate('a', 'policy', 'Retention', 2, 1),
  candidate('b', 'msa', 'Payment', 1, null),
  candidate('c', 'policy', 'Encryption', null, 2),
  candidate('d', 'msa', 'Termination', 3, 3),
];

describe('firstRelevantRanks', () => {
  it('ranks the expected section in each search mode', () => {
    expect(firstRelevantRanks(candidates, { documentId: 'msa', heading: 'Payment' })).toEqual({
      vector: 1,
      text: null,
      hybrid: 2,
    });
    expect(firstRelevantRanks(candidates, { documentId: 'policy', heading: 'Encryption' })).toEqual(
      {
        vector: null,
        text: 2,
        hybrid: 3,
      },
    );
  });

  it('accepts any section of the document when no heading is labelled', () => {
    expect(firstRelevantRanks(candidates, { documentId: 'msa', heading: null })).toEqual({
      vector: 1,
      text: 3,
      hybrid: 2,
    });
  });

  it('returns null everywhere when the expected section was not retrieved', () => {
    expect(firstRelevantRanks(candidates, { documentId: 'policy', heading: 'Missing' })).toEqual({
      vector: null,
      text: null,
      hybrid: null,
    });
  });
});

describe('summarize', () => {
  it('computes hit rates and mean reciprocal rank within k', () => {
    const metrics = summarize(
      [
        { vector: 1, text: null, hybrid: 1 },
        { vector: 4, text: 2, hybrid: 2 },
        { vector: null, text: 9, hybrid: 8 },
        { vector: 2, text: 1, hybrid: 3 },
      ],
      8,
    );

    expect(metrics.hybrid).toEqual({
      hitAt1: 0.25,
      hitAt3: 0.75,
      hitAtK: 1,
      mrr: (1 + 1 / 2 + 1 / 8 + 1 / 3) / 4,
    });
    expect(metrics.text).toEqual({ hitAt1: 0.25, hitAt3: 0.5, hitAtK: 0.5, mrr: (1 / 2 + 1) / 4 });
    expect(metrics.vector.hitAtK).toBe(0.75);
  });

  it('reports zeros for an empty benchmark', () => {
    expect(summarize([]).vector).toEqual({ hitAt1: 0, hitAt3: 0, hitAtK: 0, mrr: 0 });
  });
});
