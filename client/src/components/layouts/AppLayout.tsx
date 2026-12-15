'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ThemeToggle } from '@/components/ThemeSwitcher';
import { Wordmark } from '@/components/ui/Logo';
import { useSession } from '@/api';
import { Links } from '@/config/paths';
import { cn } from '@/lib/cn';
import { UserMenu } from './UserMenu';

interface NavItem {
  href: string;
  label: string;
  soon?: boolean;
}

const NAV: NavItem[] = [
  { href: Links.index, label: 'Overview' },
  { href: Links.chat.index, label: 'Ask' },
  { href: Links.documents.index, label: 'Documents' },
  { href: Links.quality.index, label: 'Search quality', soon: true },
];

export function AppLayout({ children }: { children: ReactNode }) {
  const { data: session } = useSession();
  const pathname = usePathname();

  if (!session) {
    return null;
  }

  const { organization } = session;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-5 px-5 sm:px-8">
          <Link href={Links.index} aria-label="Cited home" className="shrink-0">
            <Wordmark />
          </Link>

          <span className="hidden h-6 w-px bg-line-strong sm:block" />

          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-sm leading-tight font-medium">{organization.name}</p>
            <p className="font-mono text-[10px] tracking-[0.1em] text-muted uppercase">
              {organization.industry} workspace
            </p>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle className="hidden sm:inline-flex" />
            <UserMenu session={session} />
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-6 overflow-x-auto px-5 sm:px-8">
          {NAV.map(({ href, label, soon }) => {
            const active = href === Links.index ? pathname === href : pathname.startsWith(href);
            const base = 'relative shrink-0 py-3 text-sm whitespace-nowrap';

            if (soon) {
              return (
                <span
                  key={href}
                  aria-disabled="true"
                  title="Coming soon"
                  className={cn(base, 'cursor-not-allowed text-muted/80')}
                >
                  {label}
                  <sup className="ml-1 font-mono text-[9px] tracking-wider uppercase">soon</sup>
                </span>
              );
            }

            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  base,
                  'transition-colors',
                  active ? 'font-medium text-ink' : 'text-ink-soft hover:text-ink',
                )}
              >
                {label}
                {active && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-ink" />}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:py-14">{children}</main>
    </div>
  );
}
