'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Panel } from '@/components/ui/Panel';
import { useLibraryStats, useMembers, useSession } from '@/api';
import { Links } from '@/config/paths';
import { LibraryStatsStrip } from '@/features/documents/components/LibraryStatsStrip';
import { displayName } from '@/lib/displayName';

const PRINCIPLES = [
  {
    title: 'Only your documents',
    body: 'Answers are written strictly from passages retrieved from files your organization uploaded.',
  },
  {
    title: 'Every claim is cited',
    body: 'Each sentence carries a footnote to the exact document and page it came from.',
  },
  {
    title: 'Citations are verified',
    body: 'A footnote is shown only if its passage was really retrieved for that question.',
  },
  {
    title: 'No answer, no guessing',
    body: 'When the documents don’t cover it, Cited says so instead of inventing an answer.',
  },
];

const dateline = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function greeting(date: Date) {
  const hour = date.getHours();

  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

export function OverviewPage() {
  const { data: session } = useSession();
  const members = useMembers();
  const libraryStats = useLibraryStats();

  if (!session) {
    return null;
  }

  const { user, organization } = session;
  const now = new Date();

  return (
    <div className="space-y-14">
      <header className="animate-rise">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line pb-3 font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
          <span>{dateline.format(now)}</span>
          <span aria-hidden="true">—</span>
          <span>{organization.name}</span>
        </div>
        <h1 className="mt-8 font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl">
          {greeting(now)}, {displayName(user.name)}.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-soft">
          This is {organization.name}’s private knowledge base. Ask questions in plain language and
          get answers grounded in your own documents — each one footnoted, so you can open the
          source and check it.
        </p>
        <Link
          href={Links.chat.index}
          className="group mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-paper transition-colors hover:bg-ink/85"
        >
          Ask a question
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </header>

      <section aria-labelledby="principles" className="animate-rise [animation-delay:80ms]">
        <h2 id="principles" className="sr-only">
          How Cited answers
        </h2>
        <ol className="grid border-t-2 border-ink sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map(({ title, body }, index) => (
            <li
              key={title}
              className="border-b border-line py-6 sm:px-6 sm:odd:pl-0 lg:border-b-0 lg:border-l lg:first:border-l-0 lg:first:pl-0 lg:odd:pl-6 lg:first:odd:pl-0"
            >
              <span className="font-mono text-xs text-accent">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-3 font-serif text-[22px] leading-tight tracking-tight">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="library" className="animate-rise [animation-delay:120ms]">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] tracking-[0.12em] text-muted uppercase">Library</p>
            <h2 id="library" className="mt-0.5 font-serif text-2xl tracking-tight">
              What Cited can read
            </h2>
          </div>
          <Link
            href={Links.documents.index}
            className="group inline-flex items-center gap-1.5 text-sm text-accent"
          >
            Open library
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
        <LibraryStatsStrip stats={libraryStats.data} />
      </section>

      <div className="grid animate-rise gap-8 [animation-delay:160ms] lg:grid-cols-[1.6fr_1fr]">
        <Panel
          kicker="Workspace"
          title="Who can read these documents"
          action={
            members.data && (
              <span className="font-mono text-xs text-muted">
                {members.data.length} {members.data.length === 1 ? 'member' : 'members'}
              </span>
            )
          }
        >
          {members.isPending ? (
            <div className="space-y-3" aria-label="Loading members">
              {[0, 1].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="size-9 animate-ink rounded-md bg-sunken" />
                  <div className="h-3 w-48 animate-ink rounded bg-sunken" />
                </div>
              ))}
            </div>
          ) : members.isError ? (
            <p className="text-sm text-danger">Couldn’t load members.</p>
          ) : (
            <ul className="-my-2 divide-y divide-line">
              {members.data.map((member) => (
                <li key={member.id} className="flex items-center gap-3 py-3">
                  <Avatar name={member.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {member.name}
                      {member.id === user.id && (
                        <span className="ml-2 font-mono text-[10px] tracking-wider text-muted uppercase">
                          you
                        </span>
                      )}
                    </p>
                    <p className="truncate font-mono text-xs text-muted">{member.email}</p>
                  </div>
                  <Badge tone={member.role === 'admin' ? 'accent' : 'neutral'}>{member.role}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <aside className="border-l-2 border-accent pl-6">
          <p className="font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
            Margin note · Tenant boundary
          </p>
          <p className="mt-3 font-serif text-2xl leading-snug tracking-tight italic">
            Nothing in {organization.name}’s library is visible to any other organization.
          </p>
          <ol className="mt-5 space-y-3 text-sm leading-relaxed text-ink-soft">
            {[
              'Your session is pinned to this organization on the server — never chosen by the browser.',
              'Postgres row-level security hides every other organization’s rows, even from a query that forgets to filter.',
              'Automated tests sign in as another tenant and confirm these files never appear.',
            ].map((line, index) => (
              <li key={line} className="flex gap-3">
                <span className="font-mono text-xs text-accent">{index + 1}</span>
                <span>{line}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
