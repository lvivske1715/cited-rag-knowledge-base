'use client';

import { type FormEvent, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAddEvaluationCase, useDocument, useDocuments } from '@/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { getErrorMessage } from '@/lib/getErrorMessage';

const selectClass =
  'h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-[15px] text-ink focus:border-accent focus:ring-4 focus:ring-accent/12 focus:outline-none disabled:opacity-50';
const labelClass = 'mb-2 block font-mono text-[11px] tracking-[0.08em] text-muted uppercase';

export function AddQuestionForm({ onDone }: { onDone: () => void }) {
  const [question, setQuestion] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [heading, setHeading] = useState('');
  const documents = useDocuments({ page: 1, limit: 100, status: 'ready' });
  const selected = useDocument(documentId);
  const add = useAddEvaluationCase();

  const headings = useMemo(
    () => [
      ...new Set(
        (selected.data?.chunks ?? []).map(({ heading: h }) => h).filter((h): h is string => !!h),
      ),
    ],
    [selected.data?.chunks],
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate(
      { question: question.trim(), documentId, heading: heading || null },
      {
        onSuccess: () => {
          toast.success('Golden question added', { description: 'Run the benchmark to score it.' });
          onDone();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  };

  return (
    <form
      onSubmit={submit}
      className="grid animate-pop gap-4 rounded-lg border border-line bg-surface p-5 sm:grid-cols-2"
    >
      <Input
        label="Question"
        className="sm:col-span-2"
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        placeholder="Phrase it the way a colleague would ask it"
        maxLength={500}
        required
      />
      <div>
        <label htmlFor="golden-document" className={labelClass}>
          Answered by
        </label>
        <select
          id="golden-document"
          className={selectClass}
          value={documentId}
          onChange={(event) => {
            setDocumentId(event.target.value);
            setHeading('');
          }}
          required
        >
          <option value="">Choose a document…</option>
          {documents.data?.documents.map((doc) => (
            <option key={doc.id} value={doc.id}>
              {doc.title}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="golden-heading" className={labelClass}>
          Section
        </label>
        <select
          id="golden-heading"
          className={selectClass}
          value={heading}
          onChange={(event) => setHeading(event.target.value)}
          disabled={!documentId || selected.isPending}
        >
          <option value="">Any section</option>
          {headings.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={add.isPending} disabled={!question.trim() || !documentId}>
          Add question
        </Button>
      </div>
    </form>
  );
}
