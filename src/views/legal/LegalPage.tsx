import React from 'react';

import Link from 'next/link';

/** Contact address published on the website and in the store listings. */
export const CONTACT_EMAIL = 'sasha.shysh23@gmail.com';

const PAGES = [
  { href: '/about', label: 'About' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/terms', label: 'Terms of Use' },
] as const;

/**
 * The website's pages to read: About, Privacy, Terms (English only). The
 * title and the text in one column on the flat page, the way home on top and
 * the other two pages at the end.
 */
export const LegalPage: React.FC<{
  title: string;
  path: (typeof PAGES)[number]['href'];
  updated?: string;
  children: React.ReactNode;
}> = ({ title, path, updated, children }) => (
  <div className="h-full overflow-y-auto bg-p-950 text-white safe-area-padding">
    <div className="mx-auto max-w-[700px] px-4 pb-14 pt-4 2cols:px-6 md:pt-8">
      <Link
        href="/"
        className="-ml-2 inline-flex min-h-[44px] items-center gap-2.5 rounded-xl px-2 text-[15px] font-extrabold tracking-[-0.01em] transition-colors hover:bg-white/[0.06]"
      >
        <img
          src="/img/brand/icon-192.png"
          alt=""
          className="size-[28px] rounded-[7px]"
        />
        DouzePoints
      </Link>

      <main>
        <h1 className="mt-7 text-[28px] font-extrabold leading-[1.2] tracking-[-0.022em] text-balance md:mt-10 md:text-[32px]">
          {title}
        </h1>
        {updated && (
          <p className="mt-2 text-[13.5px] font-semibold text-white/75">
            Last updated: {updated}
          </p>
        )}
        <div className="mt-6 space-y-4 text-[15px] font-medium leading-[1.6] text-white/85 text-pretty">
          {children}
        </div>
      </main>

      <footer className="mt-14 flex flex-wrap gap-x-5 border-t border-hair pt-2.5 text-[13.5px] font-semibold">
        {PAGES.filter(({ href }) => href !== path).map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className="inline-flex min-h-[44px] items-center text-white/75 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white"
          >
            {label}
          </Link>
        ))}
      </footer>
    </div>
  </div>
);

export const H2: React.FC<{ id?: string; children: React.ReactNode }> = ({
  id,
  children,
}) => (
  <h2
    id={id}
    className="scroll-mt-4 !mt-11 text-[20px] font-extrabold leading-[1.3] tracking-[-0.018em] text-white text-balance"
  >
    {children}
  </h2>
);

export const H3: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="!mt-7 text-[16px] font-extrabold leading-[1.35] tracking-[-0.01em] text-white">
    {children}
  </h3>
);

export const List: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ul className="list-disc space-y-2 pl-5 marker:text-white/50">{children}</ul>
);

export const Strong: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <strong className="font-bold text-white">{children}</strong>;

export const A: React.FC<{ href: string; children: React.ReactNode }> = ({
  href,
  children,
}) => {
  const external = /^(https?:|mailto:)/.test(href);

  return (
    <a
      href={href}
      className="font-semibold text-white underline decoration-white/40 underline-offset-[3px] transition-colors [overflow-wrap:anywhere] hover:decoration-white"
      {...(external && !href.startsWith('mailto:')
        ? { target: '_blank', rel: 'noopener noreferrer' }
        : {})}
    >
      {children}
    </a>
  );
};

export const Summary: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <div className="!my-7 rounded-[14px] border border-hair bg-p-900 p-4 2cols:p-5">
    {children}
  </div>
);
