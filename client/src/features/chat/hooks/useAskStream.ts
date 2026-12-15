import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type AnswerSegment,
  askQuestion,
  type ChatMessage,
  type Citation,
  type Conversation,
  type ConversationDetailResponse,
  queryKeys,
} from '@/api';
import { getErrorMessage } from '@/lib/getErrorMessage';

export interface DraftAnswer {
  conversationId: string | null;
  question: string;
  phase: 'searching' | 'writing' | 'error';
  retrieval: { passages: number; documents: number } | null;
  segments: AnswerSegment[];
  citations: Citation[];
  error: string | null;
}

function withLastSegment(draft: DraftAnswer, update: (segment: AnswerSegment) => AnswerSegment) {
  const segments = draft.segments.length ? draft.segments : [{ text: '', citations: [] }];

  return { ...draft, segments: [...segments.slice(0, -1), update(segments.at(-1)!)] };
}

export function useAskStream(onConversationStarted: (conversationId: string) => void) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<DraftAnswer | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const appendMessages = useCallback(
    (conversationId: string, messages: ChatMessage[], conversation?: Conversation) => {
      queryClient.setQueryData<ConversationDetailResponse>(
        queryKeys.chat.conversation(conversationId),
        (old) =>
          old || conversation
            ? {
                conversation: conversation ?? old!.conversation,
                messages: [...(old?.messages ?? []), ...messages],
              }
            : old,
      );
    },
    [queryClient],
  );

  const ask = useCallback(
    async (question: string, conversationId: string | null) => {
      controllerRef.current?.abort();

      const controller = new AbortController();
      let latest: DraftAnswer | null = {
        conversationId,
        question,
        phase: 'searching',
        retrieval: null,
        segments: [],
        citations: [],
        error: null,
      };
      const update = (change: (current: DraftAnswer) => DraftAnswer) => {
        if (latest) {
          latest = change(latest);
          setDraft(latest);
        }
      };

      controllerRef.current = controller;
      setDraft(latest);

      try {
        await askQuestion(
          { question, conversationId: conversationId ?? undefined },
          {
            signal: controller.signal,
            onEvent: ({ event, data }) => {
              switch (event) {
                case 'start':
                  appendMessages(data.conversation.id, [data.userMessage], data.conversation);
                  update((current) => ({ ...current, conversationId: data.conversation.id }));
                  void queryClient.invalidateQueries({ queryKey: queryKeys.chat.conversations() });

                  if (!conversationId) {
                    onConversationStarted(data.conversation.id);
                  }

                  break;
                case 'retrieval':
                  update((current) => ({ ...current, retrieval: data }));
                  break;
                case 'block':
                  update((current) => ({
                    ...current,
                    phase: 'writing',
                    segments: [...current.segments, { text: '', citations: [] }],
                  }));
                  break;
                case 'text':
                  update((current) =>
                    withLastSegment({ ...current, phase: 'writing' }, (segment) => ({
                      ...segment,
                      text: segment.text + data.text,
                    })),
                  );
                  break;
                case 'citation':
                  update((current) => {
                    const { citation } = data;
                    const known = current.citations.some(({ n }) => n === citation.n);
                    const citations = known
                      ? current.citations.map((c) => (c.n === citation.n ? citation : c))
                      : [...current.citations, citation];

                    return withLastSegment({ ...current, citations }, (segment) =>
                      segment.citations.includes(citation.n)
                        ? segment
                        : { ...segment, citations: [...segment.citations, citation.n] },
                    );
                  });
                  break;
                case 'done':
                  appendMessages(data.conversation.id, [data.message], data.conversation);
                  void queryClient.invalidateQueries({ queryKey: queryKeys.chat.conversations() });
                  latest = null;
                  setDraft(null);
                  break;
                case 'error':
                  update((current) => ({ ...current, phase: 'error', error: data.message }));
                  break;
              }
            },
          },
        );

        update((current) =>
          current.phase === 'error'
            ? current
            : { ...current, phase: 'error', error: 'The answer was cut off. Try asking again.' },
        );
      } catch (error) {
        if (!controller.signal.aborted) {
          update((current) => ({ ...current, phase: 'error', error: getErrorMessage(error) }));
        } else if (latest?.conversationId) {
          const { conversationId: stoppedIn, segments, citations } = latest;

          appendMessages(stoppedIn, [
            {
              id: `stopped-${Date.now()}`,
              role: 'assistant',
              content: segments.map(({ text }) => text).join(''),
              status: 'stopped',
              segments,
              citations,
              rejectedCitations: 0,
              model: null,
              latencyMs: null,
              passagesSearched: latest.retrieval?.passages ?? null,
              createdAt: new Date().toISOString(),
            },
          ]);
          setDraft((current) => (current === latest ? null : current));
          // The server saves the stopped answer a moment after the connection closes.
          setTimeout(
            () =>
              queryClient.invalidateQueries({ queryKey: queryKeys.chat.conversation(stoppedIn) }),
            1500,
          );
        } else {
          setDraft((current) => (current === latest ? null : current));
        }
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
        }
      }
    },
    [appendMessages, onConversationStarted, queryClient],
  );

  const stop = useCallback(() => controllerRef.current?.abort(), []);
  const dismiss = useCallback(() => setDraft(null), []);

  return { draft, ask, stop, dismiss };
}
