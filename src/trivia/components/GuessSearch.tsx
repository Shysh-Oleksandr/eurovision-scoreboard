'use client';
import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useMemo, useRef, useState } from 'react';

import {
  SearchableEntry,
  isNumbersOnlyQuery,
  searchEntries,
} from '../daily/search';
import type { TriviaEntry } from '../triviaIndex';

import TriviaRow from './TriviaRow';

import Button from '@/components/common/Button';

interface GuessSearchProps {
  entries: SearchableEntry[];
  /** Entries already guessed: listed, but not pickable again. */
  guessed: ReadonlySet<string>;
  onGuess: (entry: TriviaEntry) => void;
  onSkip: () => void;
  /** Phones: a Cancel beside the field while it has focus. */
  stacked?: boolean;
}

/**
 * Picking a guess: a field that finds entries by any of their words
 * (country, artist, song, year), the results as the theme's board rows with
 * the song under them, and Skip. The results never show a place or points:
 * that would give the Place mark and the result clue away, and a year alone
 * lists nothing (it would list the whole final). The list opens
 * above the field; ↑ ↓ and Enter pick.
 */
const GuessSearch: React.FC<GuessSearchProps> = ({
  entries,
  guessed,
  onGuess,
  onSkip,
}) => {
  const t = useTranslations('trivia.search');
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(
    () => searchEntries(entries, query),
    [entries, query],
  );
  const open = query.trim().length > 0;
  const optionId = (index: number) => `${listId}-${index}`;

  const pick = (entry: TriviaEntry) => {
    if (guessed.has(entry.id)) return;
    onGuess(entry);
    setQuery('');
    setActive(0);
    inputRef.current?.blur();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!results.length) return;
      event.preventDefault();
      setActive((index) =>
        event.key === 'ArrowDown'
          ? Math.min(results.length - 1, index + 1)
          : Math.max(0, index - 1),
      );
    } else if (event.key === 'Enter') {
      const entry = results[active];

      if (entry) {
        event.preventDefault();
        pick(entry);
      }
    } else if (event.key === 'Escape' && query) {
      // Clears the field; a second Escape closes the screen.
      event.preventDefault();
      event.stopPropagation();
      setQuery('');
    }
  };

  return (
    <div className="relative">
      {open && (
        <div className="dp-menu absolute inset-x-0 bottom-[calc(100%+8px)] z-10 2cols:bottom-auto 2cols:top-[calc(100%+8px)] max-h-[min(320px,42dvh)] overflow-y-auto overscroll-contain p-1.5 narrow-scrollbar">
          {results.length === 0 ? (
            <p className="px-3 py-3 text-[13.5px] font-semibold text-white/70">
              {isNumbersOnlyQuery(query)
                ? t('yearOnly')
                : t('none', { query: query.trim() })}
            </p>
          ) : (
            <ul
              id={listId}
              role="listbox"
              aria-label={t('label')}
              className="flex flex-col gap-0.5"
            >
              {results.map((entry, index) => {
                const done = guessed.has(entry.id);

                return (
                  <li
                    key={entry.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === active}
                    aria-disabled={done}
                    onMouseEnter={() => setActive(index)}
                    // Keeps focus in the field, so a tap doesn't close the
                    // keyboard before the pick lands.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => pick(entry)}
                    className={`flex cursor-pointer flex-col gap-[3px] rounded-[10px] px-1.5 pb-[7px] pt-1.5 ${
                      index === active ? 'bg-white/10' : ''
                    } ${done ? 'cursor-default opacity-45' : ''}`}
                  >
                    <TriviaRow
                      code={entry.code}
                      cap={entry.year}
                      className="!h-8"
                    />
                    <span className="truncate pl-3 text-[12px] font-semibold text-white/60">
                      {entry.artist}, {entry.song}
                      {done && ` · ${t('guessed')}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      <div className="flex gap-2">
        <label
          className={`flex h-[46px] min-w-0 flex-1 items-center gap-2.5 rounded-xl border bg-black/25 px-3.5 text-[14.5px] font-semibold text-white ${
            focused ? 'border-accent' : 'border-white/15'
          }`}
        >
          <Search
            className="size-[18px] flex-none text-white/55"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={open && results.length ? listId : undefined}
            aria-activedescendant={
              open && results.length ? optionId(active) : undefined
            }
            aria-autocomplete="list"
            aria-label={t('label')}
            placeholder={t('placeholder')}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={onKeyDown}
            // 16px keeps iOS from zooming in on focus.
            className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-white/55 2cols:text-[14.5px]"
          />
          {query && (
            <button
              type="button"
              aria-label={t('clear')}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="grid size-7 flex-none place-items-center rounded-lg text-white/55 hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </label>
        <Button variant="surface" size="lg" onClick={onSkip}>
          {t('skip')}
        </Button>
      </div>
    </div>
  );
};

export default GuessSearch;
