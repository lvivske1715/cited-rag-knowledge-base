import type { AnswerSegment } from '@/api';

export type Inline = { kind: 'text'; text: string; segment: number } | { kind: 'ref'; n: number };

export type AnswerBlock =
  { type: 'paragraph'; inlines: Inline[] } | { type: 'list'; ordered: boolean; items: Inline[][] };

const LIST_ITEM = /^\s*(?:[-*•]|(\d+)[.)])\s+/;

function dropLeadingChars(line: Inline[], count: number): Inline[] {
  let remaining = count;

  return line.flatMap((inline) => {
    if (inline.kind !== 'text' || remaining === 0) {
      return [inline];
    }

    const cut = Math.min(remaining, inline.text.length);

    remaining -= cut;

    return inline.text.length > cut ? [{ ...inline, text: inline.text.slice(cut) }] : [];
  });
}

// Claude splits a cited answer into text blocks at citation boundaries, not at line breaks,
// so lines and list items are rebuilt across segments before rendering.
export function toAnswerBlocks(segments: AnswerSegment[]): AnswerBlock[] {
  const lines: Inline[][] = [[]];
  let lastTextLine = 0;

  segments.forEach((segment, index) => {
    segment.text.split('\n').forEach((part, j) => {
      if (j > 0) {
        lines.push([]);
      }

      if (part) {
        lines.at(-1)!.push({ kind: 'text', text: part, segment: index });
        lastTextLine = lines.length - 1;
      }
    });

    for (const n of segment.citations) {
      lines[lastTextLine]!.push({ kind: 'ref', n });
    }
  });

  const blocks: AnswerBlock[] = [];
  let paragraph: Inline[] | null = null;

  for (const line of lines) {
    const text = line.map((inline) => (inline.kind === 'text' ? inline.text : '')).join('');

    if (!text.trim()) {
      paragraph = null;
      continue;
    }

    const listItem = LIST_ITEM.exec(text);

    if (listItem) {
      const ordered = Boolean(listItem[1]);
      const item = dropLeadingChars(line, listItem[0].length);
      const last = blocks.at(-1);

      paragraph = null;

      if (last?.type === 'list' && last.ordered === ordered) {
        last.items.push(item);
      } else {
        blocks.push({ type: 'list', ordered, items: [item] });
      }

      continue;
    }

    if (paragraph) {
      paragraph.push({ kind: 'text', text: ' ', segment: -1 }, ...line);
    } else {
      paragraph = [...line];
      blocks.push({ type: 'paragraph', inlines: paragraph });
    }
  }

  return blocks;
}
