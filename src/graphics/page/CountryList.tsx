'use client';
import { Check, ChevronLeft, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { FillEntry } from '../templates/countryParts';

import { toBoardCountry } from './CountryButton';
import { FillGroup, searchFillGroups } from './fillEntries';

import { getFlagPath } from '@/helpers/getFlagPath';
import { useBackHandler } from '@/hooks/useBackHandler';
import { useTouchDevice } from '@/hooks/useTouchDevice';

interface Props {
  groups: readonly FillGroup[];
  contestName: string;
  /** Picked now: in sight when the list opens. */
  current?: string;
  onPick: (entry: FillEntry) => void;
  onBack: () => void;
  /** Several can be picked: these are; a press adds or takes away. */
  selected?: ReadonlySet<string>;
}

/** "Loreen – Tattoo", or the one that's known. */
const songLine = ({ artist, song }: FillEntry) =>
  [artist, song].filter(Boolean).join(' – ');

/**
 * Every country to pick, in the form's place: Back and the search stay in
 * view, the picture stays where it is. Esc and Android's Back go to the form,
 * not out of the page.
 */
const CountryList: React.FC<Props> = ({
  groups,
  contestName,
  current,
  onPick,
  onBack,
  selected,
}) => {
  const t = useTranslations('graphics.page');
  const id = useId();
  const isTouch = useTouchDevice();
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(current);
  const shown = useMemo(() => searchFillGroups(groups, query), [groups, query]);
  const flat = useMemo(() => shown.flatMap((g) => g.entries), [shown]);
  // A search puts the first match under Enter.
  const activeCode = flat.some((e) => e.code === active)
    ? active
    : flat[0]?.code;
  const isPicked = (code: string) =>
    selected ? selected.has(code) : code === current;
  const optionId = (code: string) => `${id}-${code}`;

  useBackHandler(true, onBack, { closesOnEscape: true });

  // Opens at the current country.
  useLayoutEffect(() => {
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'center' });
    // Once, as it opens.
  }, []);

  // A finger scrolls first: the keyboard would cover half of the list.
  useEffect(() => {
    (isTouch ? listRef.current : searchRef.current)?.focus({
      preventScroll: true,
    });
  }, [isTouch]);

  const go = (code: string | undefined) => {
    setActive(code);
    if (code) {
      document
        .getElementById(optionId(code))
        ?.scrollIntoView({ block: 'nearest' });
    }
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing || !flat.length) return;
    const at = flat.findIndex((entry) => entry.code === activeCode);
    const step =
      e.key === 'ArrowDown'
        ? Math.min(at + 1, flat.length - 1)
        : e.key === 'ArrowUp'
        ? Math.max(at - 1, 0)
        : null;

    if (step !== null) {
      e.preventDefault();
      go(flat[step].code);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flat[at]) onPick(flat[at]);
    }
  };
  const titleOf = (group: FillGroup) =>
    group.id === 'contest'
      ? t('list.contest', { name: contestName })
      : t(`list.${group.id}`);

  return (
    <section className="gfx-lands" aria-label={t('country')}>
      <div className="gfx-lands-top">
        <button type="button" className="gfx-back" onClick={onBack}>
          <ChevronLeft className="size-4" />
          {selected ? t('list.done') : t('list.back')}
        </button>
        <label className="dp-field gfx-lands-search">
          <Search aria-hidden="true" className="size-[18px] flex-none" />
          <input
            ref={searchRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-list`}
            aria-activedescendant={
              activeCode ? optionId(activeCode) : undefined
            }
            aria-label={t('list.search')}
            placeholder={t('list.search')}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(undefined);
              // Matches start at the top, not where the list was.
              listRef.current?.scrollIntoView({ block: 'start' });
            }}
            onKeyDown={onKeyDown}
          />
        </label>
      </div>
      <div
        ref={listRef}
        id={`${id}-list`}
        role="listbox"
        aria-multiselectable={selected ? true : undefined}
        aria-label={t('country')}
        tabIndex={-1}
        className="gfx-lands-rows"
        onKeyDown={onKeyDown}
      >
        {shown.map((group) => (
          <div
            key={group.id}
            role="group"
            aria-labelledby={`${id}-${group.id}-h`}
          >
            <p id={`${id}-${group.id}-h`} className="gfx-lands-h">
              {titleOf(group)}
            </p>
            {group.entries.map((entry) => {
              const line = songLine(entry);

              return (
                <div
                  key={entry.code}
                  id={optionId(entry.code)}
                  role="option"
                  aria-selected={isPicked(entry.code)}
                  data-active={entry.code === activeCode || undefined}
                  className="gfx-lands-row"
                  onClick={() => onPick(entry)}
                >
                  <img
                    src={getFlagPath(toBoardCountry(entry))}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width={36}
                    height={25}
                    onError={(e) => {
                      e.currentTarget.src = getFlagPath('ww');
                    }}
                  />
                  <span className="gfx-lands-t">
                    <b>{entry.name}</b>
                    {line && <small>{line}</small>}
                  </span>
                  {isPicked(entry.code) && (
                    <Check aria-hidden="true" className="size-[18px]" />
                  )}
                </div>
              );
            })}
          </div>
        ))}
        {!shown.length && <p className="gfx-lands-none">{t('list.none')}</p>}
      </div>
    </section>
  );
};

export default CountryList;
