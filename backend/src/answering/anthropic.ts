import Anthropic from '@anthropic-ai/sdk';
import type {
  BetaMessageParam,
  BetaSearchResultBlockParam,
} from '@anthropic-ai/sdk/resources/beta';
import { buildSystemPrompt, passageTitle } from './prompt';
import type { Answerer, AnswerEvent, AnswerInput, AnswerOutcome, SourcePassage } from './types';

const MAX_TOKENS = 16000;

function toSearchResult(passage: SourcePassage): BetaSearchResultBlockParam {
  return {
    type: 'search_result',
    source: `cited:passage/${passage.chunkId}`,
    title: passageTitle(passage),
    content: passage.blocks.map((text) => ({ type: 'text', text })),
    citations: { enabled: true },
  };
}

export function createAnthropicAnswerer(model: string): Answerer {
  const client = new Anthropic();

  return {
    provider: 'anthropic',
    model,
    async *answer({
      question,
      history,
      passages,
      organizationName,
      signal,
    }: AnswerInput): AsyncGenerator<AnswerEvent, AnswerOutcome> {
      const messages: BetaMessageParam[] = [
        ...history.flatMap(({ question: q, answer }): BetaMessageParam[] => [
          { role: 'user', content: q },
          { role: 'assistant', content: answer },
        ]),
        {
          role: 'user',
          content: [...passages.map(toSearchResult), { type: 'text', text: question }],
        },
      ];

      const stream = client.beta.messages.stream(
        {
          model,
          max_tokens: MAX_TOKENS,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          output_config: { effort: 'medium' },
          system: buildSystemPrompt(organizationName),
          messages,
        },
        { signal },
      );

      let inTextBlock = false;

      for await (const event of stream) {
        if (event.type === 'content_block_start') {
          inTextBlock = event.content_block.type === 'text';

          if (inTextBlock) {
            yield { type: 'block' };
          }
        } else if (event.type === 'content_block_delta' && inTextBlock) {
          const { delta } = event;

          if (delta.type === 'text_delta') {
            yield { type: 'text', text: delta.text };
          } else if (
            delta.type === 'citations_delta' &&
            delta.citation.type === 'search_result_location'
          ) {
            yield {
              type: 'citation',
              citation: {
                searchResultIndex: delta.citation.search_result_index,
                startBlockIndex: delta.citation.start_block_index,
                endBlockIndex: delta.citation.end_block_index,
                citedText: delta.citation.cited_text,
              },
            };
          }
        }
      }

      const message = await stream.finalMessage();

      return { model: message.model, refused: message.stop_reason === 'refusal' };
    },
  };
}
