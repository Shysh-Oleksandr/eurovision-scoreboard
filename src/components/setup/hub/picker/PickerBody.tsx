'use client';
import { useTranslations } from 'next-intl';
import React, {
  forwardRef,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import {
  getTabItems,
  groupByDecade,
  nextInGrid,
  PICKER_COLUMNS,
  PickerGroup,
  PickerItem,
  PickerTab,
} from './pickerItems';
import PickerMark from './PickerMark';

import { PinIcon } from '@/assets/icons/PinIcon';
import SegmentedTabs from '@/components/common/SegmentedTabs';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { CONTEST_TYPE_TAB_NAMES } from '@/data/contestTypes';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useMediaQuery } from '@/hooks/useMediaQuery';

export type PickerForm = 'panel' | 'sheet';

const TILE_GAP = 6;
/** A decade's heading with the space under it, and the space over it. */
const DECADE_HEADING = 23;
const DECADE_GAP = 16;
const ROW_HEIGHT = 44;
const ROW_GAP = 2;
/** A longer tab scrolls inside instead (Eurovision, a big quick select). */
const MAX_TAB_PANEL = 360;
const TILE_HEIGHT: Record<PickerForm, number> = { panel: 40, sheet: 44 };
/** Padding inside the scrolling areas, so the chosen tile's ring isn't clipped. */
const RING_ROOM = 2;

/** Quick select shrinks to its pin when the tab labels don't fit. */
const TAB_STEPS = [{ quick: 'label' }, { quick: 'icon' }] as const;

/** The tab panel is as tall as the tallest tab, so switching moves nothing. */
const tabPanelHeight = (
  contents: { tab: PickerTab; items: PickerItem[] }[],
  form: PickerForm,
) => {
  const heights = contents.map(({ tab, items }) => {
    if (tab === 'pinned') {
      return items.length * ROW_HEIGHT + (items.length - 1) * ROW_GAP;
    }

    const groups = groupByDecade(items);

    return groups.reduce((sum, group) => {
      const rows = Math.ceil(group.items.length / PICKER_COLUMNS);

      return (
        sum +
        rows * TILE_HEIGHT[form] +
        (rows - 1) * TILE_GAP +
        (group.decade === undefined ? 0 : DECADE_HEADING)
      );
    }, (groups.length - 1) * DECADE_GAP);
  });

  return Math.min(Math.max(0, ...heights), MAX_TAB_PANEL);
};

const ARROW_STEPS: Record<string, (columns: number) => number> = {
  ArrowRight: () => 1,
  ArrowLeft: () => -1,
  ArrowDown: (columns) => columns,
  ArrowUp: (columns) => -columns,
};

/** Arrow keys, Home and End move between a listbox's options. */
const moveFocus = (e: React.KeyboardEvent<HTMLElement>, columns: number) => {
  const options = Array.from(
    e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]'),
  );
  const index = options.indexOf(document.activeElement as HTMLElement);
  const last = options.length - 1;
  let next: number | undefined;

  if (index < 0) return;
  if (ARROW_STEPS[e.key]) next = index + ARROW_STEPS[e.key](columns);
  else if (e.key === 'Home') next = 0;
  else if (e.key === 'End') next = last;
  else return;

  e.preventDefault();
  if (next >= 0 && next <= last) options[next].focus();
};

/** The same in the grid of years, whose rows break at each decade. */
const moveInGrid = (
  e: React.KeyboardEvent<HTMLElement>,
  groups: readonly PickerGroup[],
) => {
  const options = Array.from(
    e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]'),
  );
  const index = options.indexOf(document.activeElement as HTMLElement);

  if (index < 0 || !(e.key in ARROW_STEPS || /^(Home|End)$/.test(e.key))) {
    return;
  }

  e.preventDefault();

  const next = nextInGrid(groups, index, e.key);

  if (next !== undefined) options[next].focus();
};

/** The tabbable option of a listbox: the current pick, else the first. */
const entryValue = (items: PickerItem[], value: string) =>
  items.some((item) => item.value === value) ? value : items[0]?.value;

const fullName = (item: PickerItem) =>
  item.host ? `${item.name}, ${item.host}` : item.name;

type PickerBodyProps = {
  form: PickerForm;
  value: string;
  query: string;
  results: PickerItem[];
  /** More results may still come: don't say nothing matches yet. */
  resultsLoading?: boolean;
  latest: PickerItem[];
  tabs: PickerTab[];
  tab?: PickerTab;
  onTabChange: (tab: PickerTab) => void;
  pinned: PickerItem[];
  editions: PickerItem[];
  onPick: (item: PickerItem) => void;
  /** The heading that names the picker ("Contest"). */
  labelledBy: string;
  /** The contest picker's National finals tab: its name and content. */
  finalsTab?: { label: string; content: React.ReactNode };
};

/**
 * The picker's content, the same in the desktop panel and the phone sheet:
 * Latest, then the tabs (Quick select and the series) over a grid of
 * years, newest first, by decade when there are many; it opens with the
 * current pick in the middle. While searching, one list of matches with full
 * names takes their place at the same height.
 */
const PickerBody = forwardRef<HTMLDivElement, PickerBodyProps>(
  (
    {
      form,
      value,
      query,
      results,
      resultsLoading = false,
      latest,
      tabs,
      tab,
      onTabChange,
      pinned,
      editions,
      onPick,
      labelledBy,
      finalsTab,
    },
    ref,
  ) => {
    const t = useTranslations();
    const isNarrow = useMediaQuery('(max-width: 367px)');
    const idPrefix = useId();
    const latestId = `${idPrefix}latest`;
    const mainRef = useRef<HTMLDivElement>(null);
    const tabsRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const [mainHeight, setMainHeight] = useState<number>();
    const searching = query.trim() !== '';
    const step = useFitStep(tabsRef, TAB_STEPS, {
      targets: '.dp-pick-tab-text',
    });

    // Search results keep the height Latest and the tabs had.
    useLayoutEffect(() => {
      const height = mainRef.current?.offsetHeight;

      if (!searching && height && height !== mainHeight) setMainHeight(height);
    }, [searching, mainHeight, tab, tabs.length, latest.length]);

    // The current pick in the middle of a tab that scrolls.
    useLayoutEffect(() => {
      const panel = panelRef.current;
      const picked = panel?.querySelector<HTMLElement>(
        '[role="option"][aria-selected="true"]',
      );

      if (!panel || !picked) return;

      panel.scrollTop +=
        picked.getBoundingClientRect().top -
        panel.getBoundingClientRect().top -
        (panel.clientHeight - picked.offsetHeight) / 2;
    }, [tab, searching]);

    const tabId = (id: PickerTab) => `${idPrefix}tab-${id}`;
    const panelId = (id: PickerTab) => `${idPrefix}panel-${id}`;
    const tileHeight = TILE_HEIGHT[form];

    const option = (item: PickerItem, entry: string | undefined) => ({
      type: 'button' as const,
      role: 'option',
      'aria-selected': item.value === value,
      tabIndex: item.value === entry ? 0 : -1,
      onClick: () => onPick(item),
    });

    const row = (
      item: PickerItem,
      entry: string | undefined,
      caption?: string,
    ) => (
      <button
        key={item.value}
        {...option(item, entry)}
        className={`dp-pick-row flex min-h-11 w-full items-center gap-2.5 rounded-[9px] px-2.5 py-1.5 text-left ${
          item.value === value ? 'is-on' : ''
        }`}
      >
        <PickerMark item={item} size="row" thumbnail />
        <span className="flex min-w-0 flex-col gap-[3px] leading-tight">
          <span className="truncate text-[14.5px] font-extrabold tracking-[-.01em]">
            {item.name}
          </span>
          {caption && (
            <span className="truncate text-[12px] font-semibold text-white/55">
              {caption}
            </span>
          )}
        </span>
      </button>
    );

    if (searching) {
      const entry = results[0]?.value;

      return (
        <div
          ref={ref}
          className="-mx-0.5 overflow-y-auto overscroll-contain p-0.5"
          style={{ height: mainHeight }}
        >
          {results.length ? (
            <div
              role="listbox"
              aria-labelledby={labelledBy}
              onKeyDown={(e) => moveFocus(e, 1)}
              className="dp-pick-options flex flex-col gap-0.5"
            >
              {results.map((item) =>
                row(
                  item,
                  entry,
                  item.host ??
                    (item.series
                      ? undefined
                      : t('setup.eventSetupModal.picker.quickSelect')),
                ),
              )}
            </div>
          ) : resultsLoading ? (
            <QueryNotice
              view="loading"
              onRetry={() => undefined}
              className="py-8"
            />
          ) : (
            <p className="px-2.5 py-5 text-[14px] leading-normal text-white/70">
              {t('setup.eventSetupModal.picker.noResults', {
                query: query.trim(),
              })}
            </p>
          )}
        </div>
      );
    }

    const latestEntry = entryValue(latest, value);
    const tabItems = tab ? getTabItems(tab, pinned, editions) : [];
    const tabEntry = entryValue(tabItems, value);
    const groups = groupByDecade(tabItems);
    const height = tabPanelHeight(
      tabs.map((id) => ({
        tab: id,
        items: getTabItems(id, pinned, editions),
      })),
      form,
    );
    const yearTile = (item: PickerItem) => {
      const on = item.value === value;

      return item.thumbnailUrl ? (
        <button
          key={item.value}
          {...option(item, tabEntry)}
          aria-label={fullName(item)}
          className={`dp-pick-thumb rounded-[9px] text-[14.5px] font-extrabold tracking-[-.01em] ${
            on ? 'is-on' : ''
          }`}
          style={{
            height: tileHeight,
            backgroundImage: `url(${item.thumbnailUrl})`,
          }}
        >
          {item.year}
        </button>
      ) : (
        <button
          key={item.value}
          {...option(item, tabEntry)}
          aria-label={fullName(item)}
          className={`dp-pick-tile flex items-center justify-center gap-[7px] rounded-[9px] px-1.5 text-[14.5px] font-extrabold tracking-[-.01em] ${
            on ? 'is-on' : ''
          }`}
          style={{ height: tileHeight }}
        >
          <PickerMark item={item} size={isNarrow ? 'tileNarrow' : 'tile'} />
          {item.year}
        </button>
      );
    };

    return (
      <div ref={ref}>
        <div ref={mainRef}>
          {latest.length > 0 && (
            <>
              <h4
                id={latestId}
                className="mb-2 px-0.5 text-[12.5px] font-bold text-white/70"
              >
                {t('setup.eventSetupModal.picker.latest')}
              </h4>
              <div
                role="listbox"
                aria-labelledby={latestId}
                aria-orientation="horizontal"
                onKeyDown={(e) => moveFocus(e, latest.length)}
                className="dp-pick-options flex gap-1.5"
              >
                {latest.map((item) => {
                  const on = item.value === value;
                  const label = (
                    <>
                      <span className="text-[15px] font-extrabold leading-none tracking-[-.01em]">
                        {item.year}
                      </span>
                      {item.series && (
                        <span className="max-w-full truncate text-[12px] font-semibold leading-none opacity-75">
                          {CONTEST_TYPE_TAB_NAMES[item.series]}
                        </span>
                      )}
                    </>
                  );

                  return item.thumbnailUrl ? (
                    <button
                      key={item.value}
                      {...option(item, latestEntry)}
                      aria-label={fullName(item)}
                      className={`dp-pick-thumb flex h-[76px] min-w-0 flex-1 basis-0 flex-col items-center justify-end gap-[5px] rounded-xl px-0.5 pb-3 ${
                        on ? 'is-on' : ''
                      }`}
                      style={{ backgroundImage: `url(${item.thumbnailUrl})` }}
                    >
                      {label}
                    </button>
                  ) : (
                    <button
                      key={item.value}
                      {...option(item, latestEntry)}
                      aria-label={fullName(item)}
                      className={`dp-pick-latest flex h-[76px] min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-[5px] rounded-xl px-0.5 ${
                        on ? 'is-on' : ''
                      }`}
                    >
                      <PickerMark item={item} size="latest" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tabs.length > 1 && tab && (
            <div
              ref={tabsRef}
              className="mt-3.5"
              {...fitStepAttributes(TAB_STEPS[step])}
            >
              <SegmentedTabs
                tabs={tabs.map((id) => ({
                  value: id,
                  label:
                    id === 'finals' ? (
                      <span className="dp-pick-tab-text block truncate">
                        {finalsTab?.label}
                      </span>
                    ) : id === 'pinned' ? (
                      <span className="flex min-w-0 items-center justify-center gap-1.5">
                        <PinIcon className="size-[15px] flex-none" />
                        <span className="dp-pick-tab-text dp-pick-quick-text truncate">
                          {t('setup.eventSetupModal.picker.quickSelect')}
                        </span>
                      </span>
                    ) : (
                      <span className="dp-pick-tab-text block truncate">
                        {CONTEST_TYPE_TAB_NAMES[id]}
                      </span>
                    ),
                }))}
                value={tab}
                onChange={onTabChange}
                ariaLabelledBy={labelledBy}
                tabId={tabId}
                panelId={panelId}
                large={form === 'sheet'}
                fill
                className="flex"
              />
            </div>
          )}

          {tab && (
            <div
              ref={panelRef}
              role="tabpanel"
              id={panelId(tab)}
              aria-labelledby={tabs.length > 1 ? tabId(tab) : labelledBy}
              className="-mx-0.5 mt-2 overflow-y-auto overscroll-contain p-0.5"
              style={{ height: height + RING_ROOM * 2 }}
            >
              {tab === 'finals' ? (
                finalsTab?.content
              ) : tab === 'pinned' ? (
                <div
                  role="listbox"
                  aria-labelledby={tabId(tab)}
                  onKeyDown={(e) => moveFocus(e, 1)}
                  className="dp-pick-options flex flex-col gap-0.5"
                >
                  {tabItems.map((item) => row(item, tabEntry, item.caption))}
                </div>
              ) : (
                <div
                  role="listbox"
                  aria-labelledby={tabs.length > 1 ? tabId(tab) : labelledBy}
                  onKeyDown={(e) => moveInGrid(e, groups)}
                  className="dp-pick-options flex flex-col gap-4"
                >
                  {groups.map(({ decade, items }) => {
                    const headingId = `${idPrefix}decade-${decade}`;
                    const tiles = (
                      <div className="grid grid-cols-4 gap-1.5">
                        {items.map(yearTile)}
                      </div>
                    );

                    return decade === undefined ? (
                      <React.Fragment key="all">{tiles}</React.Fragment>
                    ) : (
                      <div
                        key={decade}
                        role="group"
                        aria-labelledby={headingId}
                      >
                        <h5
                          id={headingId}
                          className="mb-2 px-0.5 text-[12.5px] font-bold leading-[15px] text-white/70"
                        >
                          {t('history.front.decade', {
                            decade: String(decade),
                          })}
                        </h5>
                        {tiles}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  },
);

PickerBody.displayName = 'PickerBody';

export default PickerBody;
