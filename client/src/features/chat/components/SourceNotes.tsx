import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import type { Citation } from '@/api';
import { documentHref } from '@/config/paths';
import { cn } from '@/lib/cn';
import { formatPages } from '@/lib/format';
import { truncate } from '../utils/chat';

interface SourceNotesProps {
  footnoteId: (n: number) => string;
  citations: Citation[];
  activeCitation: number | null;
  onActivateCitation: (n: number | null) => void;
}

export function SourceNotes({
  footnoteId,
  citations,
  activeCitation,
  onActivateCitation,
}: SourceNotesProps) {
  if (citations.length === 0) {
    return null;
  }

  return (
    <section aria-label="Sources" className="mt-7">
      <div className="mb-1 flex items-center gap-3">
        <span className="h-px w-10 bg-ink" />
        <p className="font-mono text-[10px] tracking-[0.12em] text-muted uppercase">Sources</p>
      </div>
      <ol>
        {citations.map((citation) => {
          const pages = formatPages(citation.pageStart, citation.pageEnd);

          return (
            <li
              key={citation.n}
              id={footnoteId(citation.n)}
              onMouseEnter={() => onActivateCitation(citation.n)}
              onMouseLeave={() => onActivateCitation(null)}
              className={cn(
                '-mx-3 grid scroll-mt-40 grid-cols-[22px_minmax(0,1fr)] gap-x-3 rounded-md px-3 py-3 transition-colors',
                activeCitation === citation.n && 'bg-highlight/30',
              )}
            >
              <span className="pt-px font-mono text-xs font-medium text-accent">{citation.n}</span>
              <div className="min-w-0">
                <p className="text-sm leading-snug">
                  <span className="font-medium">{citation.documentTitle}</span>
                  {citation.heading && <span className="text-ink-soft"> · {citation.heading}</span>}
                  {pages && <span className="font-mono text-xs text-muted"> · {pages}</span>}
                </p>
                {citation.quotes.map((quote) => (
                  <blockquote
                    key={quote}
                    className="mt-1.5 font-serif text-[15px] leading-relaxed text-ink-soft italic"
                  >
                    “{truncate(quote, 320)}”
                  </blockquote>
                ))}
                <Link
                  href={documentHref(citation.documentId, citation.chunkId)}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs text-accent hover:underline"
                >
                  Open passage
                  <ArrowUpRight className="size-3" />
                </Link>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
