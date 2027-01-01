'use client';
import {
  ChevronDown,
  Dice5,
  Eraser,
  RotateCcw,
  Send,
  Shuffle,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useShallow } from 'zustand/shallow';

import {
  lineupErrorCode,
  suggestionErrorKey,
  useSuggestEntryMutation,
} from '@/api/lineupLibrary';
import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import FramedModal from '@/components/common/Modal/FramedModal';
import ModalBottomContent from '@/components/common/Modal/ModalBottomContent';
import { useGroupLabel } from '@/components/setup/hub/lineup/lineupLabels';
import StatsFlag, {
  useFlagSettings,
} from '@/components/simulation/finalStats/StatsFlag';
import {
  diffContestSongs,
  effectiveEntrySong,
  ENTRY_SONG_TEXT_MAX,
  EntrySong,
  entrySongFor,
  normalizeEntrySong,
  sameEntrySong,
} from '@/data/countries/entrySongs';
import {
  loadSongPools,
  makeUpEntrySong,
  SongPools,
  takenKeys,
} from '@/data/songGenerator/generator';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useConfirmModalClose } from '@/hooks/useConfirmModalClose';
import { BaseCountry, CountryAssignmentGroup } from '@/models';
import { playHaptic } from '@/native/haptics';
import { sharesOneFlag } from '@/sharedFlag/sharesOneFlag';
import { useIsOffline } from '@/state/connectivityStore';
import { useCountriesStore } from '@/state/countriesStore';
import { currentLineupSongs, useLineupSongs } from '@/state/editionSongs';
import { useEntrySongsEditorStore } from '@/state/entrySongsEditorStore';
import { useGeneralStore } from '@/state/generalStore';
import {
  isOfficialEntrySong,
  useOfficialEntriesStore,
} from '@/state/officialEntriesStore';
import { openSignIn } from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';
import { isCustomEntryCode } from '@/theme/hosting';

interface Row {
  artist: string;
  song: string;
}

type Draft = Record<string, Row>;

interface Group {
  key: string;
  label: string;
  countries: BaseCountry[];
}

type Column = 'artist' | 'song';

const EMPTY_ROW: Row = { artist: '', song: '' };
/** After the modal's opening animation has put its own focus. */
const FOCUS_DELAY_MS = 150;

const rowOf = (entry: EntrySong | null | undefined): Row => ({
  artist: entry?.artist ?? '',
  song: entry?.song ?? '',
});

const isFull = (row: Row) => !!row.artist.trim() && !!row.song.trim();

/** Same text once trimmed: what Save would store doesn't change. */
const sameDraft = (a: Draft, b: Draft) =>
  Object.keys(a).every(
    (code) =>
      a[code].artist.trim() === (b[code]?.artist ?? '').trim() &&
      a[code].song.trim() === (b[code]?.song ?? '').trim(),
  );

/** What a bulk change replaced, so Undo can put it back. */
interface LastAction {
  message: string;
  previous: Draft;
}

/**
 * Artists and songs: every entry of the contest by stage, its artist and
 * song as fields, a die that makes up both, and one Set all menu (make up
 * the empty ones or all, the edition's real songs, clear) whose changes
 * leave a line with Undo. Save stores only what differs from the edition
 * (docs/entry-songs.md §4).
 */
const EntrySongsModal: React.FC = () => {
  const t = useTranslations('setup.entrySongs');
  const tStage = useTranslations('setup.stageSetup');
  const locale = useLocale();
  const groupLabel = useGroupLabel();
  const flagSettings = useFlagSettings();
  const { focusCode, focusStageId, close } = useEntrySongsEditorStore(
    useShallow((state) => ({
      focusCode: state.focusCode,
      focusStageId: state.focusStageId,
      close: state.close,
    })),
  );
  const lineupSongs = useLineupSongs();
  const official = useOfficialEntriesStore();
  const contestYear = useGeneralStore((state) => state.settings.contestYear);
  const contestType = useGeneralStore((state) => state.settings.contestType);
  const tSuggest = useTranslations('lineupLibrary.suggest');
  const tKeep = useTranslations('confirm');
  const user = useAuthStore((state) => state.user);
  const offline = useIsOffline();
  const { confirm } = useConfirmation();
  const suggestEntry = useSuggestEntryMutation();

  // The contest as it was when the editor opened: entries don't move while
  // their songs are typed.
  const [groups] = useState<Group[]>(() => {
    const { eventAssignments, configuredEventStages, getAllCountries } =
      useCountriesStore.getState();
    const countries = getAllCountries();
    const stages = [...configuredEventStages].sort((a, b) => a.order - b.order);
    const keys = [
      CountryAssignmentGroup.TO_BE_DRAWN,
      ...stages.map((stage) => stage.id),
      CountryAssignmentGroup.NOT_QUALIFIED,
    ];

    return keys
      .map((key) => ({
        key,
        label:
          stages.find((stage) => stage.id === key)?.name ?? groupLabel(key),
        countries: countries
          .filter((country) => eventAssignments[country.code] === key)
          .sort((a, b) => a.name.localeCompare(b.name, locale)),
      }))
      .filter((group) => group.countries.length > 0);
  });
  const codes = useMemo(
    () => groups.flatMap((group) => group.countries.map((c) => c.code)),
    [groups],
  );
  // Every entry has the same flag (docs/shared-flag.md).
  const isShared = useMemo(
    () => sharesOneFlag(groups.flatMap((group) => group.countries)),
    [groups],
  );
  const [initial] = useState<Draft>(() => {
    const { contestSongs } = useCountriesStore.getState();
    const lineup = currentLineupSongs();
    const year = useGeneralStore.getState().settings.contestYear;

    return Object.fromEntries(
      codes.map((code) => [
        code,
        rowOf(effectiveEntrySong(lineup, contestSongs, year, code)),
      ]),
    );
  });
  const [draft, setDraft] = useState<Draft>(initial);
  const [last, setLast] = useState<LastAction | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const poolsRef = useRef<SongPools | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const isDirty = !sameDraft(draft, initial);
  const realCodes = codes.filter((code) =>
    entrySongFor(lineupSongs, contestYear, code),
  );
  const emptyCount = codes.filter((code) => !isFull(draft[code])).length;

  // The name lists are a separate download: fetch them as the editor opens.
  useEffect(() => {
    loadSongPools()
      .then((pools) => {
        poolsRef.current = pools;
      })
      .catch(() => undefined);
  }, []);

  // Opened from a tile: that entry's artist; from a stage: its group. The
  // modal renders the list a moment after it mounts, so this waits for it
  // (and for the modal's own opening focus).
  const focusedRef = useRef(false);
  const attachList = useCallback(
    (node: HTMLDivElement | null) => {
      listRef.current = node;
      if (!node || focusedRef.current) return;
      focusedRef.current = true;

      window.setTimeout(() => {
        if (focusCode) {
          const field = node.querySelector<HTMLInputElement>(
            `[data-songs-code="${CSS.escape(
              focusCode,
            )}"][data-songs-col="artist"]`,
          );

          field?.scrollIntoView({ block: 'center' });
          field?.focus({ preventScroll: true });
        } else if (focusStageId) {
          node
            .querySelector(`[data-songs-group="${CSS.escape(focusStageId)}"]`)
            ?.scrollIntoView({ block: 'start' });
        }
      }, FOCUS_DELAY_MS);
    },
    [focusCode, focusStageId],
  );

  const getPools = async (): Promise<SongPools | null> => {
    if (poolsRef.current) return poolsRef.current;

    try {
      poolsRef.current = await loadSongPools();

      return poolsRef.current;
    } catch {
      toast.error(t('loadFailed'));

      return null;
    }
  };

  const run = (message: string, next: Draft) => {
    setLast({ message, previous: draft });
    setDraft(next);
    playHaptic({ id: 'selection' });
  };

  const undo = () => {
    if (!last) return;
    setDraft(last.previous);
    setLast(null);
    playHaptic({ id: 'undo' });
  };

  const setField = (code: string, column: Column, value: string) => {
    // Typing ends what the last bulk change's Undo would put back.
    setLast(null);
    setDraft((current) => ({
      ...current,
      [code]: { ...current[code], [column]: value },
    }));
  };

  const makeUpOne = async (code: string) => {
    const pools = await getPools();

    if (!pools) return;

    setDraft((current) => {
      const others = Object.entries(current)
        .filter(([other]) => other !== code)
        .map(([, row]) => row);

      return {
        ...current,
        [code]: makeUpEntrySong(pools, code, Math.random, takenKeys(others)),
      };
    });
    setLast(null);
    playHaptic({ id: 'selection' });
  };

  const fillEmpty = async () => {
    const pools = await getPools();

    if (!pools) return;

    const taken = takenKeys(Object.values(draft));
    const next = { ...draft };
    let count = 0;

    codes.forEach((code) => {
      const row = draft[code];

      if (isFull(row)) return;
      const made = makeUpEntrySong(pools, code, Math.random, taken);

      next[code] = {
        artist: row.artist.trim() ? row.artist : made.artist,
        song: row.song.trim() ? row.song : made.song,
      };
      count += 1;
    });

    run(t('doneFillEmpty', { count }), next);
  };

  const fillAll = async () => {
    const pools = await getPools();

    if (!pools) return;

    const taken = new Set<string>();

    run(
      t('doneFillAll'),
      Object.fromEntries(
        codes.map((code) => [
          code,
          makeUpEntrySong(pools, code, Math.random, taken),
        ]),
      ),
    );
  };

  const takeRealSongs = () => {
    const next = { ...draft };

    realCodes.forEach((code) => {
      next[code] = rowOf(entrySongFor(lineupSongs, contestYear, code));
    });
    run(t('doneReal', { year: lineupSongs.year }), next);
  };

  const clearAll = () =>
    run(
      t('doneClear'),
      Object.fromEntries(codes.map((code) => [code, EMPTY_ROW])),
    );

  const save = () => {
    const state = useCountriesStore.getState();
    const year = useGeneralStore.getState().settings.contestYear;
    const wanted = Object.fromEntries(
      codes.map((code) => [code, normalizeEntrySong(draft[code])]),
    );
    const inEditor = new Set(codes);
    // Songs of entries not in the editor (moved to the pool) stay.
    const kept = Object.fromEntries(
      Object.entries(state.contestSongs).filter(
        ([code]) => !inEditor.has(code),
      ),
    );

    state.setContestSongs({
      ...kept,
      ...diffContestSongs(wanted, currentLineupSongs(), year),
    });
    close();
  };

  const { onClickOutside: confirmClose } = useConfirmModalClose({
    onClose: close,
    confirmKey: 'close-entry-songs',
    title: t('confirmCloseTitle'),
    description: t('confirmCloseDescription'),
  });
  const requestClose = isDirty ? confirmClose : close;

  // Enter, ↓ and ↑ move to the same field in the next / previous entry.
  const moveFocus = (index: number, column: Column, delta: 1 | -1) => {
    listRef.current
      ?.querySelector<HTMLInputElement>(
        `[data-songs-index="${index + delta}"][data-songs-col="${column}"]`,
      )
      ?.focus();
  };

  // Offers a row's artist and song as the country's real entry for the year
  // (the lineup library, ADR 0003). Only real countries, both fields typed.
  const year = Number(contestYear);
  // Official entries are Eurovision's: a JESC or Asia entry isn't one.
  const canSuggestReal = contestType === 'esc';
  const suggestReal = (country: { code: string; name: string }) => {
    const row = normalizeEntrySong(draft[country.code]);

    if (!row?.artist || !row.song || !year) return;
    if (!user) {
      openSignIn('song');

      return;
    }
    confirm({
      key: 'suggest-real-entry',
      alwaysAsk: true,
      title: t('suggestTitle', { country: country.name }),
      description: t('suggestDescription', {
        artist: row.artist,
        song: row.song,
        country: country.name,
        year,
      }),
      confirmText: tKeep('suggest'),
      onConfirm: async () => {
        try {
          await suggestEntry.mutateAsync({
            countryCode: country.code,
            year,
            artist: row.artist as string,
            song: row.song as string,
          });
          toast.success(t('suggestSent', { country: country.name }));
        } catch (e) {
          toast.error(tSuggest(suggestionErrorKey(lineupErrorCode(e))));
        }
      },
    });
  };

  const menuItems: AnchoredMenuEntry[] = [
    {
      label: t('fillEmpty'),
      description: emptyCount === 0 ? t('fillEmptyNone') : t('fillEmptyHint'),
      icon: <Dice5 className="size-[17px]" />,
      disabled: emptyCount === 0,
      onClick: () => void fillEmpty(),
    },
    {
      label: t('fillAll'),
      icon: <Shuffle className="size-[17px]" />,
      onClick: () => void fillAll(),
    },
    ...(realCodes.length > 0
      ? ([
          {
            label: t('realSongs', { year: lineupSongs.year }),
            description: t('realSongsHint'),
            icon: <RotateCcw className="size-[17px]" />,
            onClick: takeRealSongs,
          },
        ] as AnchoredMenuEntry[])
      : []),
    'hr',
    {
      label: t('clearAll'),
      icon: <Eraser className="size-[17px]" />,
      variant: 'danger',
      onClick: clearAll,
    },
  ];

  let index = -1;

  return (
    <FramedModal
      isOpen
      onClose={requestClose}
      title={t('title')}
      overlayClassName="!z-[1003]"
      widthClassName="2cols:!w-[min(100%,820px)] 2cols:!max-w-[820px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[760px] 2cols:!min-h-[420px]"
      footer={
        <ModalBottomContent
          className="dp-frame-foot"
          onClose={requestClose}
          onSave={save}
          saveButtonDisabled={!isDirty}
        />
      }
    >
      <div className="dp-songs">
        {groups.length === 0 ? (
          <p className="py-10 text-center text-[14px] font-semibold text-white/70 text-balance">
            {t('empty')}
          </p>
        ) : (
          <>
            <div className="flex min-h-10 items-center gap-2">
              <h3 className="min-w-0 flex-1 truncate text-[15px] font-extrabold tracking-[-0.01em]">
                {tStage('entries', { count: codes.length })}
              </h3>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={!!menuAnchor}
                onClick={(e) => {
                  const target = e.currentTarget;

                  setMenuAnchor((open) => (open ? null : target));
                }}
                className={`dp-act ${
                  menuAnchor ? 'is-on' : ''
                } flex h-[40px] flex-none items-center gap-2 rounded-xl pl-3 pr-2.5 text-[13.5px] font-extrabold normal-case`}
              >
                <Dice5
                  className="size-[17px] flex-none text-white/70"
                  aria-hidden="true"
                />
                {t('setAll')}
                <ChevronDown
                  className="size-4 flex-none text-white/70"
                  aria-hidden="true"
                />
              </button>
            </div>

            <p className="dp-ss-line">
              {last ? (
                <>
                  {last.message}{' '}
                  <button type="button" onClick={undo} className="dp-ss-undo">
                    {tStage('undo')}
                  </button>
                </>
              ) : (
                <span className="text-white/55">{t('hint')}</span>
              )}
            </p>
            <p aria-live="polite" className="sr-only">
              {last?.message ?? ''}
            </p>

            <div ref={attachList} role="table" aria-label={t('title')}>
              <div role="rowgroup" className="dp-songs-head">
                <div role="row" className="dp-songs-grid">
                  <span role="columnheader" className="dp-songs-entry">
                    <span className="sr-only">{t('entry')}</span>
                  </span>
                  <span role="columnheader" className="dp-songs-artist">
                    {t('artist')}
                  </span>
                  <span role="columnheader" className="dp-songs-song">
                    {t('song')}
                  </span>
                  <span role="columnheader" className="dp-songs-dice" />
                </div>
              </div>

              {groups.map((group) => (
                <div
                  key={group.key}
                  role="rowgroup"
                  data-songs-group={group.key}
                  className="scroll-mt-12"
                >
                  {groups.length > 1 && (
                    <div role="row" className="dp-songs-group">
                      <span role="rowheader">{group.label}</span>
                    </div>
                  )}
                  {group.countries.map((country) => {
                    index += 1;
                    const row = draft[country.code] ?? EMPTY_ROW;
                    const rowIndex = index;
                    // The row still shows the year's official entry.
                    const officialRow =
                      isOfficialEntrySong(
                        lineupSongs,
                        official,
                        country.code,
                      ) &&
                      sameEntrySong(
                        normalizeEntrySong(row),
                        official.songs[country.code],
                      );
                    const field = (column: Column) => (
                      <input
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        enterKeyHint="next"
                        maxLength={ENTRY_SONG_TEXT_MAX}
                        value={row[column]}
                        placeholder={t(column)}
                        aria-label={t(
                          column === 'artist' ? 'artistOf' : 'songOf',
                          { country: country.name },
                        )}
                        data-songs-code={country.code}
                        data-songs-index={rowIndex}
                        data-songs-col={column}
                        onChange={(e) =>
                          setField(country.code, column, e.target.value)
                        }
                        onKeyDown={(e) => {
                          if (
                            e.key === 'Enter' ||
                            e.key === 'ArrowDown' ||
                            e.key === 'ArrowUp'
                          ) {
                            e.preventDefault();
                            moveFocus(
                              rowIndex,
                              column,
                              e.key === 'ArrowUp' ? -1 : 1,
                            );
                          }
                        }}
                        className="dp-songs-field w-full min-w-0 rounded-[9px] px-[11px] font-semibold text-white placeholder:text-white/35"
                      />
                    );

                    return (
                      <div
                        key={country.code}
                        role="row"
                        className="dp-songs-grid dp-songs-row"
                      >
                        <div
                          role="rowheader"
                          className="dp-songs-entry flex min-w-0 items-center gap-[11px]"
                        >
                          {!isShared && (
                            <StatsFlag
                              country={country}
                              settings={flagSettings}
                            />
                          )}
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate text-[14px] font-bold leading-[1.2]">
                              {country.name}
                            </span>
                            {officialRow && (
                              <span className="truncate text-[12px] font-semibold text-white/55">
                                {t('officialEntry')}
                              </span>
                            )}
                          </span>
                        </div>
                        <div role="cell" className="dp-songs-artist">
                          {field('artist')}
                        </div>
                        <div role="cell" className="dp-songs-song">
                          {field('song')}
                        </div>
                        <div className="dp-songs-dice flex justify-end gap-1.5">
                          {canSuggestReal &&
                            !isCustomEntryCode(country.code) && (
                              <button
                                type="button"
                                title={t('suggestFor', {
                                  country: country.name,
                                })}
                                aria-label={t('suggestFor', {
                                  country: country.name,
                                })}
                                disabled={
                                  offline ||
                                  !year ||
                                  !isFull(row) ||
                                  suggestEntry.isPending ||
                                  officialRow
                                }
                                onClick={() => suggestReal(country)}
                                className="dp-act grid size-[38px] place-items-center rounded-[10px] disabled:opacity-40"
                              >
                                <Send
                                  className="size-[17px]"
                                  aria-hidden="true"
                                />
                              </button>
                            )}
                          <button
                            type="button"
                            title={t('makeUpFor', { country: country.name })}
                            aria-label={t('makeUpFor', {
                              country: country.name,
                            })}
                            onClick={() => void makeUpOne(country.code)}
                            className="dp-act grid size-[38px] place-items-center rounded-[10px]"
                          >
                            <Dice5 className="size-[18px]" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <AnchoredMenu
        open={!!menuAnchor}
        anchor={menuAnchor}
        onClose={() => setMenuAnchor(null)}
        items={menuItems}
        placement="bottom-end"
        className="min-w-[300px] max-w-[min(360px,calc(100vw-16px))]"
        ariaLabel={t('setAll')}
      />
    </FramedModal>
  );
};

export default EntrySongsModal;
