'use client';

import { ArrowUp, Square } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';

interface ComposerProps {
  streaming: boolean;
  onAsk: (question: string) => void;
  onStop: () => void;
  hint: string | null;
  placeholder: string;
}

const MAX_CHARS = 2000;

export function Composer({ streaming, onAsk, onStop, hint, placeholder }: ComposerProps) {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;

    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [value]);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();

    const question = value.trim();

    if (question && !streaming) {
      onAsk(question);
      setValue('');
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      submit(event);
    }
  };

  return (
    <div className="sticky bottom-0 bg-linear-to-t from-paper from-70% to-transparent pt-8 pb-5">
      <form
        onSubmit={submit}
        className="flex items-end gap-2 rounded-[26px] border border-line-strong bg-surface py-1.5 pr-1.5 pl-5 transition-shadow focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/12"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          maxLength={MAX_CHARS}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label="Your question"
          className="max-h-44 min-h-10 flex-1 resize-none bg-transparent py-2 text-[15px] leading-6 placeholder:text-muted focus:outline-none"
        />
        {streaming ? (
          <Button size="icon" variant="secondary" onClick={onStop} aria-label="Stop answering">
            <Square className="size-3.5 fill-current" />
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            variant="accent"
            disabled={!value.trim()}
            aria-label="Ask"
          >
            <ArrowUp className="size-4" />
          </Button>
        )}
      </form>
      {hint && (
        <p className="mt-2 px-5 text-center font-mono text-[10px] leading-relaxed text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
