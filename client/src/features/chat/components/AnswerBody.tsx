import { type ReactNode, useMemo } from 'react';
import type { AnswerSegment } from '@/api';
import { cn } from '@/lib/cn';
import { type Inline, toAnswerBlocks } from '../utils/answerBlocks';

interface AnswerBodyProps {
  footnoteId: (n: number) => string;
  segments: AnswerSegment[];
  activeCitation: number | null;
  onActivateCitation: (n: number | null) => void;
  writing?: boolean;
}

function renderText(text: string) {
  return text
    .split(/\*\*(.+?)\*\*/g)
    .map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part));
}

export function AnswerBody({
  footnoteId,
  segments,
  activeCitation,
  onActivateCitation,
  writing,
}: AnswerBodyProps) {
  const blocks = useMemo(() => toAnswerBlocks(segments), [segments]);

  const renderInlines = (inlines: Inline[]): ReactNode =>
    inlines.map((inline, i) => {
      if (inline.kind === 'ref') {
        return (
          <sup key={i} className="ml-px">
            <a
              href={`#${footnoteId(inline.n)}`}
              onMouseEnter={() => onActivateCitation(inline.n)}
              onMouseLeave={() => onActivateCitation(null)}
              onFocus={() => onActivateCitation(inline.n)}
              onBlur={() => onActivateCitation(null)}
              aria-label={`Source ${inline.n}`}
              className={cn(
                'rounded-sm px-0.5 font-mono text-[0.62em] font-medium text-accent transition-colors',
                activeCitation === inline.n ? 'bg-accent text-accent-ink' : 'hover:bg-accent-soft',
              )}
            >
              {inline.n}
            </a>
          </sup>
        );
      }

      const cites = segments[inline.segment]?.citations ?? [];

      return (
        <span
          key={i}
          className={cn(
            activeCitation !== null && cites.includes(activeCitation) && 'marker animate-mark',
          )}
        >
          {renderText(inline.text)}
        </span>
      );
    });

  const caret = writing && (
    <span
      aria-hidden="true"
      className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] animate-ink bg-ink"
    />
  );

  return (
    <div className="space-y-4 font-serif text-[18px] leading-8 text-ink">
      {blocks.map((block, index) => {
        const last = index === blocks.length - 1;

        if (block.type === 'paragraph') {
          return (
            <p key={index}>
              {renderInlines(block.inlines)}
              {last && caret}
            </p>
          );
        }

        const List = block.ordered ? 'ol' : 'ul';

        return (
          <List
            key={index}
            className={cn(
              'space-y-2 pl-6',
              block.ordered ? 'list-decimal marker:font-mono marker:text-sm' : 'list-[square]',
              'marker:text-muted',
            )}
          >
            {block.items.map((item, i) => (
              <li key={i} className="pl-1">
                {renderInlines(item)}
                {last && i === block.items.length - 1 && caret}
              </li>
            ))}
          </List>
        );
      })}
      {blocks.length === 0 && caret && <p>{caret}</p>}
    </div>
  );
}
