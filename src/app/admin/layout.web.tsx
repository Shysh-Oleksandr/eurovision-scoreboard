'use client';

import React, { useEffect } from 'react';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { useAuthStore } from '@/state/useAuthStore';

/** Every admin page. A new one goes here too, or nothing leads to it. */
const PAGES = [
  { href: '/admin/reports', label: 'Reports' },
  { href: '/admin/errors', label: 'Errors' },
  { href: '/admin/lineups', label: 'Lineups' },
  { href: '/admin/sounds', label: 'Sounds' },
] as const;

/**
 * What the admin pages share: the admins-only check, the bar that leads from
 * one to another, and the scrolling page under it. Pages render their `<main>`
 * only. Website only, in English.
 */
function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isAdmin = useAuthStore((state) => !!state.user?.isAdmin);
  const hasToken = useAuthStore((state) => state.accessToken !== null);

  useEffect(() => {
    if (hasToken && !isAdmin) router.push('/');
  }, [hasToken, isAdmin, router]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-p-950 p-8 text-white">
        Checking access…
      </div>
    );
  }

  return (
    <div className="safe-area-padding flex h-full flex-col bg-p-950 text-white">
      <header className="flex-none border-b border-hair bg-p-900">
        <div className="mx-auto flex h-[52px] max-w-[1240px] items-stretch gap-1 px-3 md:gap-5 md:px-7">
          <Link
            href="/"
            title="Back to the scoreboard"
            className="-ml-2 flex flex-none items-center gap-2.5 rounded-xl px-2 text-[15px] font-extrabold tracking-[-0.01em] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          >
            <img
              src="/img/brand/icon-192.png"
              alt=""
              className="size-[28px] rounded-[7px]"
            />
            <span className="sr-only md:not-sr-only">DouzePoints</span>
          </Link>
          <nav
            aria-label="Admin pages"
            className="flex min-w-0 items-stretch overflow-x-auto [scrollbar-width:none] md:gap-1"
          >
            {PAGES.map(({ href, label }) => {
              const isCurrent =
                pathname === href || pathname.startsWith(`${href}/`);

              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`relative flex flex-none items-center px-1.5 text-[14px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent md:px-3 ${
                    isCurrent ? 'text-white' : 'text-white/75 hover:text-white'
                  }`}
                >
                  {label}
                  {isCurrent && (
                    <span
                      aria-hidden
                      className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-accent md:inset-x-3"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      {/* Keyed by page: each one starts at its top. */}
      <div key={pathname} className="min-h-0 flex-1 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}

export default AdminLayout;
