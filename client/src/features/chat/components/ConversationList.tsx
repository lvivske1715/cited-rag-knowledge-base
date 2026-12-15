import { Plus } from 'lucide-react';
import Link from 'next/link';
import type { Conversation } from '@/api';
import { chatHref } from '@/config/paths';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';

interface ConversationListProps {
  conversations: Conversation[] | undefined;
  activeId: string | null;
  loading: boolean;
}

export function ConversationList({ conversations, activeId, loading }: ConversationListProps) {
  return (
    <nav aria-label="Your questions" className="lg:sticky lg:top-36">
      <div className="flex items-center justify-between border-b border-ink pb-2">
        <p className="font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
          Your questions
        </p>
        <Link
          href={chatHref()}
          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
        >
          <Plus className="size-3.5" />
          New
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3 py-4" aria-label="Loading conversations">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-3 animate-ink rounded bg-sunken" />
          ))}
        </div>
      ) : !conversations?.length ? (
        <p className="py-4 text-sm leading-relaxed text-muted">
          Questions you ask are kept here. Only you can see them.
        </p>
      ) : (
        <ol className="max-h-[60vh] overflow-y-auto py-1 lg:max-h-[calc(100dvh-14rem)]">
          {conversations.map((conversation) => {
            const active = conversation.id === activeId;

            return (
              <li key={conversation.id}>
                <Link
                  href={chatHref(conversation.id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'block border-l-2 py-2 pr-2 pl-3 transition-colors',
                    active
                      ? 'border-ink text-ink'
                      : 'border-transparent text-ink-soft hover:border-line-strong hover:text-ink',
                  )}
                >
                  <span
                    className={cn('line-clamp-2 text-sm leading-snug', active && 'font-medium')}
                  >
                    {conversation.title}
                  </span>
                  <span className="mt-0.5 block font-mono text-[10px] text-muted">
                    {formatDate(conversation.updatedAt)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </nav>
  );
}
