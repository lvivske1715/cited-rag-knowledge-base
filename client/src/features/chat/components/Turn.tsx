'use client';

import { AlertTriangle, BadgeCheck, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { AnswerSegment, ChatMessage, Citation } from '@/api';
import { Button } from '@/components/ui/Button';
import { Links } from '@/config/paths';
import { formatDuration, plural } from '@/lib/format';
import type { DraftAnswer } from '../hooks/useAskStream';
import { describeModel } from '../utils/chat';
import { AnswerBody } from './AnswerBody';
import { SourceNotes } from './SourceNotes';

interface TurnProps {
  index: number;
  question: string;
  answer: ChatMessage | null;
  draft?: DraftAnswer;
  organizationName: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
      {children}
    </p>
  );
}

function InkDots() {
  return (
    <span className="inline-flex gap-1" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          style={{ animationDelay: `${i * 0.2}s` }}
          className="size-1 animate-ink rounded-full bg-ink"
        />
      ))}
    </span>
  );
}

function CitedAnswer({
  id,
  segments,
  citations,
  writing,
}: {
  id: string;
  segments: AnswerSegment[];
  citations: Citation[];
  writing?: boolean;
}) {
  const [activeCitation, setActiveCitation] = useState<number | null>(null);
  const footnoteId = (n: number) => `fn-${id}-${n}`;

  return (
    <>
      <AnswerBody
        footnoteId={footnoteId}
        segments={segments}
        activeCitation={activeCitation}
        onActivateCitation={setActiveCitation}
        writing={writing}
      />
      <SourceNotes
        footnoteId={footnoteId}
        citations={citations}
        activeCitation={activeCitation}
        onActivateCitation={setActiveCitation}
      />
    </>
  );
}

function NotFound({
  message,
  organizationName,
}: {
  message: ChatMessage;
  organizationName: string;
}) {
  const searched = message.passagesSearched ?? 0;

  return (
    <div className="border-l-2 border-line-strong pl-5">
      <Kicker>Not in your documents</Kicker>
      <p className="mt-2 font-serif text-[18px] leading-8">{message.content}</p>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        {searched > 0
          ? `Cited read ${plural(searched, 'passage')} from ${organizationName}’s library and none of them answers this, so it won’t guess.`
          : `${organizationName}’s library has no indexed documents that match yet. `}
        {searched === 0 && (
          <Link href={Links.documents.index} className="text-accent hover:underline">
            Add documents
          </Link>
        )}
      </p>
    </div>
  );
}

function AnswerMeta({ message }: { message: ChatMessage }) {
  const sources = message.citations?.length ?? 0;

  return (
    <Kicker>
      <span className="inline-flex items-center gap-1 text-verified">
        <BadgeCheck className="size-3.5" />
        {plural(sources, 'source')} verified
      </span>
      {message.passagesSearched !== null && (
        <>
          <span aria-hidden="true">·</span>
          <span>{plural(message.passagesSearched, 'passage')} read</span>
        </>
      )}
      {message.rejectedCitations > 0 && (
        <>
          <span aria-hidden="true">·</span>
          <span title="Citations that didn’t match a retrieved passage are removed">
            {plural(message.rejectedCitations, 'citation')} dropped
          </span>
        </>
      )}
      {message.model && message.model !== 'extractive' && (
        <>
          <span aria-hidden="true">·</span>
          <span className="normal-case">{describeModel(message.model)}</span>
        </>
      )}
      {message.latencyMs !== null && (
        <>
          <span aria-hidden="true">·</span>
          <span>{formatDuration(message.latencyMs)}</span>
        </>
      )}
    </Kicker>
  );
}

function SavedAnswer({
  message,
  organizationName,
}: {
  message: ChatMessage;
  organizationName: string;
}) {
  if (message.status === 'not_found') {
    return <NotFound message={message} organizationName={organizationName} />;
  }

  if (message.status === 'failed') {
    return (
      <p className="flex items-start gap-2.5 text-sm text-danger">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        {message.content}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {message.status === 'answered' ? (
        <AnswerMeta message={message} />
      ) : (
        <Kicker>Stopped before the end</Kicker>
      )}
      <CitedAnswer
        id={message.id}
        segments={message.segments ?? [{ text: message.content, citations: [] }]}
        citations={message.citations ?? []}
      />
    </div>
  );
}

function StreamingAnswer({
  draft,
  organizationName,
  onRetry,
  onDismiss,
}: {
  draft: DraftAnswer;
  organizationName: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}) {
  if (draft.phase === 'error') {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
        <AlertTriangle className="size-4 shrink-0" />
        <span className="flex-1">{draft.error}</span>
        <Button size="sm" variant="secondary" onClick={onRetry}>
          <RotateCcw className="size-3.5" />
          Ask again
        </Button>
        <Button size="sm" variant="ghost" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
    );
  }

  const writing = draft.segments.some(({ text }) => text);

  return (
    <div className="space-y-4" aria-live="polite" aria-busy="true">
      <Kicker>
        {draft.retrieval ? (
          <>
            <span>
              Read {plural(draft.retrieval.passages, 'passage')} from{' '}
              {plural(draft.retrieval.documents, 'document')}
            </span>
            {!writing && (
              <>
                <span aria-hidden="true">·</span>
                <span>Writing</span>
                <InkDots />
              </>
            )}
          </>
        ) : (
          <>
            <span>Searching {organizationName}’s library</span>
            <InkDots />
          </>
        )}
      </Kicker>
      {writing && (
        <CitedAnswer id="draft" segments={draft.segments} citations={draft.citations} writing />
      )}
    </div>
  );
}

export function Turn({
  index,
  question,
  answer,
  draft,
  organizationName,
  onRetry,
  onDismiss,
}: TurnProps) {
  return (
    <article className="animate-rise border-t border-line pt-6 first:border-t-2 first:border-ink">
      <Kicker>Question {String(index + 1).padStart(2, '0')}</Kicker>
      <h2 className="mt-2 font-serif text-[26px] leading-snug tracking-tight text-balance whitespace-pre-line">
        {question}
      </h2>
      <div className="mt-6">
        {draft ? (
          <StreamingAnswer
            draft={draft}
            organizationName={organizationName}
            onRetry={onRetry}
            onDismiss={onDismiss}
          />
        ) : (
          answer && <SavedAnswer message={answer} organizationName={organizationName} />
        )}
      </div>
    </article>
  );
}
