import { describe, expect, it } from 'vitest';
import { CitationLedger, toSourcePassage } from '../src/answering';
import type { RetrievedPassage } from '../src/retrieval/search';

function passage(chunkId: string, content: string): RetrievedPassage {
  return {
    chunkId,
    documentId: `doc-${chunkId}`,
    documentTitle: `Document ${chunkId}`,
    fileType: 'md',
    chunkIndex: 0,
    heading: 'Dosing',
    content,
    pageStart: 2,
    pageEnd: 2,
    score: 1,
    similarity: 0.8,
    vectorRank: 1,
    textRank: 1,
  };
}

const passages = [
  toSourcePassage(
    passage('a', 'Give 30 mL/kg of crystalloid. Reassess after each bolus. Stop if overloaded.'),
  ),
  toSourcePassage(passage('b', 'Apixaban 5 mg twice daily.')),
];

describe('toSourcePassage', () => {
  it('splits a passage into sentence blocks that join back to the original text', () => {
    expect(passages[0]!.blocks).toHaveLength(3);
    expect(passages[0]!.blocks.join('')).toBe(passages[0]!.content);
  });
});

describe('CitationLedger', () => {
  it('accepts a citation whose text matches the retrieved passage', () => {
    const ledger = new CitationLedger(passages);
    const citation = ledger.verify({
      searchResultIndex: 0,
      startBlockIndex: 0,
      endBlockIndex: 2,
      citedText: 'Give 30 mL/kg of crystalloid.  Reassess after each bolus.',
    });

    expect(citation).toMatchObject({
      n: 1,
      chunkId: 'a',
      pageStart: 2,
      quotes: ['Give 30 mL/kg of crystalloid. Reassess after each bolus.'],
    });
    expect(ledger.rejected).toBe(0);
  });

  it('numbers footnotes per passage in the order they are first cited', () => {
    const ledger = new CitationLedger(passages);
    const cite = (searchResultIndex: number, start: number) =>
      ledger.verify({
        searchResultIndex,
        startBlockIndex: start,
        endBlockIndex: start + 1,
        citedText: passages[searchResultIndex]!.blocks[start]!,
      });

    expect(cite(1, 0)?.n).toBe(1);
    expect(cite(0, 2)?.n).toBe(2);
    expect(cite(0, 0)?.n).toBe(2);
    expect(ledger.citations.map((c) => c.quotes.length)).toEqual([1, 2]);
  });

  it.each([
    [
      'a passage that was not retrieved',
      { searchResultIndex: 5, startBlockIndex: 0, endBlockIndex: 1 },
    ],
    ['an empty block range', { searchResultIndex: 0, startBlockIndex: 1, endBlockIndex: 1 }],
    [
      'a range past the end of the passage',
      { searchResultIndex: 1, startBlockIndex: 0, endBlockIndex: 2 },
    ],
    ['a negative index', { searchResultIndex: -1, startBlockIndex: 0, endBlockIndex: 1 }],
  ])('rejects a citation to %s', (_label, location) => {
    const ledger = new CitationLedger(passages);

    expect(ledger.verify({ ...location, citedText: 'Give 30 mL/kg of crystalloid.' })).toBeNull();
    expect(ledger.rejected).toBe(1);
    expect(ledger.citations).toEqual([]);
  });

  it('rejects a citation whose quoted text differs from the passage', () => {
    const ledger = new CitationLedger(passages);

    expect(
      ledger.verify({
        searchResultIndex: 1,
        startBlockIndex: 0,
        endBlockIndex: 1,
        citedText: 'Apixaban 10 mg twice daily.',
      }),
    ).toBeNull();
    expect(ledger.rejected).toBe(1);
  });
});
