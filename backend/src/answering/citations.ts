import type { RetrievedPassage } from '../retrieval/search';
import type { Citation, RawCitation, SourcePassage } from './types';

const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

export function toSourcePassage(passage: RetrievedPassage): SourcePassage {
  const blocks = [...segmenter.segment(passage.content)]
    .map(({ segment }) => segment)
    .filter((segment) => segment.trim());

  return { ...passage, blocks: blocks.length > 0 ? blocks : [passage.content] };
}

function normalize(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

export class CitationLedger {
  readonly citations: Citation[] = [];
  rejected = 0;

  constructor(private readonly passages: SourcePassage[]) {}

  verify(raw: RawCitation): Citation | null {
    const passage = this.passages[raw.searchResultIndex];
    const { startBlockIndex: start, endBlockIndex: end } = raw;

    if (
      !passage ||
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end <= start ||
      end > passage.blocks.length
    ) {
      this.rejected++;

      return null;
    }

    const quote = normalize(passage.blocks.slice(start, end).join(''));

    if (quote !== normalize(raw.citedText)) {
      this.rejected++;

      return null;
    }

    let citation = this.citations.find(({ chunkId }) => chunkId === passage.chunkId);

    if (!citation) {
      citation = {
        n: this.citations.length + 1,
        chunkId: passage.chunkId,
        documentId: passage.documentId,
        documentTitle: passage.documentTitle,
        heading: passage.heading,
        pageStart: passage.pageStart,
        pageEnd: passage.pageEnd,
        quotes: [],
      };
      this.citations.push(citation);
    }

    if (!citation.quotes.includes(quote)) {
      citation.quotes.push(quote);
    }

    return citation;
  }
}
