import { NOT_FOUND_TEXT } from '../constants/chat';
import type { Answerer, AnswerEvent, AnswerInput, AnswerOutcome } from './types';

const MAX_PASSAGES = 3;
const SENTENCES_PER_PASSAGE = 2;

export function createExtractiveAnswerer(): Answerer {
  return {
    provider: 'extractive',
    model: 'extractive',
    async *answer({ passages }: AnswerInput): AsyncGenerator<AnswerEvent, AnswerOutcome> {
      const outcome = { model: 'extractive', refused: false };
      const matches = passages
        .map((passage, index) => ({ passage, index }))
        .filter(({ passage }) => passage.textRank !== null)
        .slice(0, MAX_PASSAGES);

      if (matches.length === 0) {
        yield { type: 'block' };
        yield { type: 'text', text: NOT_FOUND_TEXT };

        return outcome;
      }

      yield { type: 'block' };
      yield { type: 'text', text: 'The closest passages in your documents say:\n\n' };

      for (const [i, { passage, index }] of matches.entries()) {
        const end = Math.min(SENTENCES_PER_PASSAGE, passage.blocks.length);
        const quote = passage.blocks.slice(0, end).join('');

        yield { type: 'block' };
        yield { type: 'text', text: `${i > 0 ? '\n' : ''}- ` };
        yield { type: 'block' };
        yield {
          type: 'citation',
          citation: {
            searchResultIndex: index,
            startBlockIndex: 0,
            endBlockIndex: end,
            citedText: quote,
          },
        };
        yield { type: 'text', text: quote.trim() };
      }

      return outcome;
    },
  };
}
