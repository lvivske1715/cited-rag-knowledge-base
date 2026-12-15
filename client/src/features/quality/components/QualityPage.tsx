'use client';

import { useState } from 'react';
import { type QualityPeriod, useSession } from '@/api';
import { AnswerMetrics } from './AnswerMetrics';
import { Benchmark } from './Benchmark';

export function QualityPage() {
  const { data: session } = useSession();
  const [days, setDays] = useState<QualityPeriod>(30);

  if (!session) {
    return null;
  }

  return (
    <div className="space-y-16">
      <header className="animate-rise">
        <p className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
          Search quality · {session.organization.name}
        </p>
        <h1 className="mt-5 max-w-3xl font-serif text-5xl leading-[1.05] tracking-tight">
          Is Cited finding the right passages?
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-soft">
          Answers are only as good as the passages search hands to them. This page measures both:
          how real questions are being answered, and how often search ranks the right section for
          questions with a known answer.
        </p>
      </header>

      <AnswerMetrics days={days} onDaysChange={setDays} />
      <Benchmark isAdmin={session.user.role === 'admin'} />
    </div>
  );
}
