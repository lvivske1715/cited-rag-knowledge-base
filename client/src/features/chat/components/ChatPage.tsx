'use client';

import { ArrowRight, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  ApiError,
  type ChatMessage,
  useConversation,
  useConversations,
  useDeleteConversation,
  useSession,
} from '@/api';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { chatHref } from '@/config/paths';
import { formatDate } from '@/lib/format';
import { getErrorMessage } from '@/lib/getErrorMessage';
import { useAskStream } from '../hooks/useAskStream';
import { describeAssistant, SUGGESTED_QUESTIONS } from '../utils/chat';
import { Composer } from './Composer';
import { ConversationList } from './ConversationList';
import { Turn } from './Turn';

interface SavedTurn {
  question: ChatMessage;
  answer: ChatMessage | null;
}

function pairMessages(messages: ChatMessage[]) {
  const turns: SavedTurn[] = [];

  for (const message of messages) {
    if (message.role === 'user') {
      turns.push({ question: message, answer: null });
    } else if (turns.length > 0 && !turns.at(-1)!.answer) {
      turns.at(-1)!.answer = message;
    }
  }

  return turns;
}

export function ChatPage() {
  const router = useRouter();
  const conversationId = useSearchParams().get('c');
  const { data: session } = useSession();
  const conversations = useConversations();
  const conversation = useConversation(conversationId);
  const removeConversation = useDeleteConversation();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const onConversationStarted = useCallback(
    (id: string) => router.replace(chatHref(id), { scroll: false }),
    [router],
  );
  const { draft, ask, stop, dismiss } = useAskStream(onConversationStarted);

  const turns = useMemo(
    () => pairMessages(conversationId ? (conversation.data?.messages ?? []) : []),
    [conversationId, conversation.data?.messages],
  );
  const visibleDraft = draft && draft.conversationId === conversationId ? draft : null;
  const pendingQuestionSaved = Boolean(visibleDraft && turns.length > 0 && !turns.at(-1)!.answer);
  const streaming = Boolean(visibleDraft && visibleDraft.phase !== 'error');

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [visibleDraft?.question, turns.length, conversationId]);

  if (!session) {
    return null;
  }

  const { organization } = session;
  const suggestions = SUGGESTED_QUESTIONS[organization.industry];
  const notFound = conversation.error instanceof ApiError && conversation.error.status === 404;
  const isEmpty = !conversationId && !visibleDraft;
  const askHere = (question: string) => ask(question, conversationId);

  return (
    <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-14">
      <aside className="order-2 lg:order-1">
        <ConversationList
          conversations={conversations.data?.conversations}
          activeId={conversationId}
          loading={conversations.isPending}
        />
      </aside>

      <div className="order-1 flex min-h-[calc(100dvh-14rem)] min-w-0 flex-col lg:order-2">
        <div className="mx-auto w-full max-w-[46rem] flex-1">
          {isEmpty ? (
            <header className="animate-rise pt-2">
              <p className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
                Ask · {organization.name}
              </p>
              <h1 className="mt-5 font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl">
                What do you need to know?
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
                Answers come only from {organization.name}’s documents. Every sentence carries a
                footnote you can open and check, and if the library doesn’t cover it, Cited says so.
              </p>

              <section aria-labelledby="suggestions" className="mt-12">
                <p
                  id="suggestions"
                  className="font-mono text-[10px] tracking-[0.12em] text-muted uppercase"
                >
                  Try asking
                </p>
                <ol className="mt-3 border-t border-ink">
                  {suggestions.map((question, index) => (
                    <li key={question}>
                      <button
                        type="button"
                        onClick={() => askHere(question)}
                        className="group flex w-full items-baseline gap-4 border-b border-line py-3.5 text-left"
                      >
                        <span className="font-mono text-xs text-accent">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="font-serif text-xl tracking-tight transition-colors group-hover:text-accent">
                          {question}
                        </span>
                        <ArrowRight className="ml-auto size-4 shrink-0 -translate-x-1 self-center text-accent opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            </header>
          ) : notFound ? (
            <div className="py-10">
              <p className="font-mono text-[11px] tracking-[0.14em] text-muted uppercase">
                Not found
              </p>
              <h1 className="mt-3 font-serif text-4xl tracking-tight">
                This conversation isn’t available.
              </h1>
              <p className="mt-2 text-ink-soft">
                It may have been deleted. Conversations are private to the person who started them.
              </p>
              <Link
                href={chatHref()}
                className="mt-6 inline-block text-sm text-accent hover:underline"
              >
                Ask a new question →
              </Link>
            </div>
          ) : (
            <>
              {conversation.data && (
                <div className="mb-8 flex items-center justify-between gap-4">
                  <p className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
                    Conversation · {formatDate(conversation.data.conversation.createdAt)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </button>
                </div>
              )}

              {conversationId && conversation.isPending && !visibleDraft ? (
                <div className="space-y-4" aria-label="Loading conversation">
                  <div className="h-7 w-2/3 animate-ink rounded bg-sunken" />
                  <div className="h-4 w-full animate-ink rounded bg-sunken" />
                  <div className="h-4 w-5/6 animate-ink rounded bg-sunken" />
                </div>
              ) : (
                <div className="space-y-14">
                  {turns.map((turn, index) => {
                    const pending = pendingQuestionSaved && index === turns.length - 1;

                    return (
                      <Turn
                        key={turn.question.id}
                        index={index}
                        question={turn.question.content}
                        answer={turn.answer}
                        draft={pending ? visibleDraft! : undefined}
                        organizationName={organization.name}
                        onRetry={() => askHere(turn.question.content)}
                        onDismiss={dismiss}
                      />
                    );
                  })}
                  {visibleDraft && !pendingQuestionSaved && (
                    <Turn
                      index={turns.length}
                      question={visibleDraft.question}
                      answer={null}
                      draft={visibleDraft}
                      organizationName={organization.name}
                      onRetry={() => askHere(visibleDraft.question)}
                      onDismiss={dismiss}
                    />
                  )}
                </div>
              )}
            </>
          )}
          <div ref={endRef} />
        </div>

        {!notFound && (
          <div className="mx-auto w-full max-w-[46rem]">
            <Composer
              streaming={streaming}
              onAsk={askHere}
              onStop={stop}
              hint={describeAssistant(conversations.data?.assistant)}
              placeholder={
                turns.length > 0 || visibleDraft
                  ? 'Ask a follow-up question…'
                  : `Ask ${organization.name}’s documents…`
              }
            />
          </div>
        )}
      </div>

      {conversation.data && (
        <ConfirmDialog
          open={confirmDelete}
          title="Delete this conversation?"
          description={`“${conversation.data.conversation.title}” and its answers will be removed. The documents it cited are not affected.`}
          confirmLabel="Delete conversation"
          tone="danger"
          loading={removeConversation.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() =>
            removeConversation.mutate(conversation.data.conversation.id, {
              onSuccess: () => router.replace(chatHref()),
              onError: (error) => toast.error(getErrorMessage(error)),
              onSettled: () => setConfirmDelete(false),
            })
          }
        />
      )}
    </div>
  );
}
