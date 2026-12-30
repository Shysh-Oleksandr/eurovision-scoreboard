'use client';
import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef } from 'react';

/** The front pages' search. "/" puts the cursor in it (not while typing elsewhere). */
const HistorySearchField: React.FC<{
  query: string;
  onQuery: (query: string) => void;
  placeholder: string;
}> = ({ query, onQuery, placeholder }) => {
  const t = useTranslations('history');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;

      if (
        target &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };

    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="dp-lib-search mt-3 flex h-[50px] min-w-0 items-center rounded-xl 2cols:h-[60px] 2cols:rounded-[14px]">
      <Search
        className="ml-3.5 size-5 flex-none text-[var(--accent)] 2cols:ml-[18px] 2cols:size-[22px]"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="text"
        role="searchbox"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-[16px] font-semibold text-white outline-none placeholder:text-white/55 2cols:text-[17px]"
      />
      {query ? (
        <button
          type="button"
          onClick={() => {
            onQuery('');
            inputRef.current?.focus();
          }}
          aria-label={t('front.clearSearch')}
          className="mr-1.5 grid size-9 flex-none place-items-center rounded-lg text-white/60 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="size-[18px]" aria-hidden="true" />
        </button>
      ) : (
        <kbd className="mr-4 hidden rounded-[7px] border border-white/15 px-[7px] py-[3px] font-[inherit] text-[12px] font-bold text-white/55 md:block">
          /
        </kbd>
      )}
    </div>
  );
};

export default HistorySearchField;
