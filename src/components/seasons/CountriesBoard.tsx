'use client';

import {
  ChevronDown,
  Dice5,
  ExternalLink,
  ListChecks,
  PencilLine,
  Plus,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Undo2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

import SeasonDialog from './SeasonDialog';
import { openAddNationalFinal, useSeasonUiStore } from './seasonUiStore';

import {
  useOfficialEntriesQuery,
  useOfficialLineupsQuery,
} from '@/api/lineupLibrary';
import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import ChoiceRow from '@/components/common/ChoiceRow';
import FramedModal from '@/components/common/Modal/FramedModal';
import { BoardCap, BoardFlag } from '@/components/setup/hub/lineup/CountryTile';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import {
  Field,
  INPUT_CLASS,
} from '@/components/setup/widgets-section/contests/dialogFields';
import type { EntrySong } from '@/data/countries/entrySongs';
import { loadSongPools, makeUpEntrySong } from '@/data/songGenerator/generator';
import { toast } from '@/helpers/toast';
import { addLibraryFinals, undoLibraryFinals } from '@/seasons/libraryFinals';
import {
  currentLineupCodes,
  entryOf,
  seasonContestSnapshot,
  setCountryEntries,
  setCountryEntry,
  setCountrySelection,
  setCountryWithdrawn,
  switchToSeasonContest,
} from '@/seasons/seasonActions';
import { snapshotLineupCodes } from '@/seasons/seasonCountries';
import {
  availableLibraryFinals,
  contestTitle,
  finalOf,
  isDecided,
  mainOf,
  seasonFacts,
} from '@/seasons/seasonFacts';
import { quickResultForSeasonContests } from '@/seasons/seasonQuickResult';
import { useSeasonStore } from '@/seasons/seasonStore';
import { restorableRealSong, seasonEntryFor } from '@/seasons/songResolver';
import type {
  ContestSeason,
  EntrySource,
  SeasonCountry,
} from '@/seasons/types';
import { createRng } from '@/state/allocationDraw/rng';
import { useCountriesStore } from '@/state/countriesStore';
import { useLineupSongs } from '@/state/editionSongs';

type Tab = 'all' | 'finals' | 'internal' | 'withdrawn';

const songText = (song?: EntrySong) =>
  [song?.artist, song?.song].filter(Boolean).join(' – ');

/** The countries in the main contest's own order, withdrawn ones last. */
const orderedCodes = (season: ContestSeason, lineup: string[]) => {
  const all = Object.keys(season.countries);
  const ordered = [
    ...lineup.filter((code) => season.countries[code]),
    ...all.filter((code) => !lineup.includes(code)),
  ];

  return [
    ...ordered.filter((c) => season.countries[c].selection !== 'withdrawn'),
    ...ordered.filter((c) => season.countries[c].selection === 'withdrawn'),
  ];
};

/**
 * The countries board (spec §4, mock 02 §3): the main contest's countries as
 * board rows, each with how it picks its entry and what it sends, and where
 * that came from. One action per kind stays visible (⟳ for internal, Open
 * or Set up for a national final, Undo for withdrawn); the rest is in the
 * row's ⋯, which starts with how the country picks its entry.
 */
const CountriesBoard: React.FC = () => {
  const isOpen = useSeasonUiStore((state) => state.board);
  const season = useSeasonStore((state) => state.season);

  if (!season || !isOpen) return null;

  return <Board season={season} />;
};

const Board: React.FC<{ season: ContestSeason }> = ({ season }) => {
  const t = useTranslations('seasons.board');
  const openContestId = useSeasonStore((state) => state.openContestId);
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const lineup = useLineupSongs();
  const official = useOfficialEntriesQuery(season.year);
  const lineups = useOfficialLineupsQuery(season.year);
  const [tab, setTab] = useState<Tab>('all');
  const [bulkAnchor, setBulkAnchor] = useState<HTMLElement | null>(null);
  const [running, setRunning] = useState(false);
  // The empty row's link may still be adding the library's finals.
  const adding = useSeasonStore((state) => !!state.addingFinals);
  const working = running || adding;
  // A bulk run's progress ("3 of 14") while it goes, Stop checked between
  // contests; then its line, with Undo where it can be undone.
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const stopRef = useRef(false);
  const [line, setLine] = useState<{
    text: string;
    undo?: () => Promise<unknown>;
  } | null>(null);
  const [typing, setTyping] = useState<string | null>(null);
  const [choosing, setChoosing] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);

  const close = () => useSeasonUiStore.setState({ board: false });
  const mainOpen = openContestId === season.mainContestId;
  const countries = useMemo(
    () => new Map(getAllCountries().map((c) => [c.code, c])),
    [getAllCountries],
  );
  const edition = lineup.year === String(season.year) ? lineup.songs : {};
  const officialSongs = useMemo(
    () =>
      Object.fromEntries(
        (official.data ?? []).map((e) => [
          e.countryCode,
          { artist: e.artist, song: e.song },
        ]),
      ) as Record<string, EntrySong>,
    [official.data],
  );
  // The main contest's order: live when it's open, else its saved lineup.
  const [savedLineup, setSavedLineup] = useState<string[]>([]);

  useEffect(() => {
    if (mainOpen) return;
    let alive = true;

    void seasonContestSnapshot(season.mainContestId).then((snapshot) => {
      if (alive && snapshot) setSavedLineup(snapshotLineupCodes(snapshot));
    });

    return () => {
      alive = false;
    };
  }, [mainOpen, season.mainContestId]);
  const codes = orderedCodes(
    season,
    mainOpen ? currentLineupCodes() : savedLineup,
  );
  const facts = seasonFacts(season);

  const kindOf = (country: SeasonCountry): Tab =>
    country.selection === 'withdrawn'
      ? 'withdrawn'
      : country.selection === 'national-final'
      ? 'finals'
      : 'internal';
  const counts = {
    all: codes.length,
    finals: codes.filter((c) => kindOf(season.countries[c]) === 'finals')
      .length,
    internal: codes.filter((c) => kindOf(season.countries[c]) === 'internal')
      .length,
    withdrawn: codes.filter((c) => kindOf(season.countries[c]) === 'withdrawn')
      .length,
  };
  const shown = codes.filter(
    (c) => tab === 'all' || kindOf(season.countries[c]) === tab,
  );

  const undecided = codes.filter((c) => {
    const country = season.countries[c];

    return country.selection !== 'withdrawn' && !isDecided(season, country);
  });
  const libraryFinals = availableLibraryFinals(season, lineups.data ?? []);

  const run = async (work: () => Promise<unknown>) => {
    setRunning(true);
    try {
      await work();
    } catch {
      toast.error(t('failed'));
    } finally {
      setRunning(false);
    }
  };

  // A change on one row makes a bulk change's Undo stale.
  const rowRun = (work: () => Promise<unknown>) => {
    setLine(null);

    return run(work);
  };

  const makeUpForUndecided = () =>
    run(async () => {
      const before = Object.fromEntries(
        undecided.map((code) => [
          code,
          {
            entry: season.countries[code].entry,
            source: season.countries[code].entrySource,
          },
        ]),
      );
      const pools = await loadSongPools();
      const taken = new Set<string>();
      const seed = Date.now().toString(36);

      await setCountryEntries(
        Object.fromEntries(
          undecided.map((code) => [
            code,
            {
              entry: makeUpEntrySong(
                pools,
                code,
                createRng(`${seed}:${code}`),
                taken,
              ),
              source: 'made-up' as EntrySource,
            },
          ]),
        ),
      );
      setLine({
        text: t('madeUpLine', { count: undecided.length }),
        undo: () => setCountryEntries(before),
      });
    });

  const startFromLibrary = () =>
    run(async () => {
      const added = await addLibraryFinals(libraryFinals);

      if (added.length > 0) {
        setLine({
          text: t('addedLine', { count: added.length }),
          undo: () => undoLibraryFinals(season._id, added),
        });
      }
    });

  const quickAll = () =>
    run(async () => {
      stopRef.current = false;
      try {
        const done = await quickResultForSeasonContests(
          facts.unfinishedFinals.map((c) => c.contestId!),
          {
            onProgress: (doneSoFar, total) =>
              setProgress({ done: doneSoFar, total }),
            shouldStop: () => stopRef.current,
          },
        );

        setLine({ text: t('resultsLine', { count: done }) });
      } finally {
        setProgress(null);
      }
    });

  const bulkItems: AnchoredMenuEntry[] = [
    {
      label: t('makeUp'),
      description: t('makeUpHint', { count: undecided.length }),
      icon: <Dice5 className="size-4" />,
      disabled: undecided.length === 0,
      onClick: () => void makeUpForUndecided(),
    },
    {
      label: t('useLibrary'),
      description: t('useLibraryHint', { count: libraryFinals.length }),
      icon: <ExternalLink className="size-4" />,
      disabled: libraryFinals.length === 0,
      onClick: () => void startFromLibrary(),
    },
    {
      label: t('quickAll'),
      description: t('quickAllHint', { count: facts.unfinishedFinals.length }),
      icon: <SkipForward className="size-4" />,
      disabled: facts.unfinishedFinals.length === 0,
      onClick: () => void quickAll(),
    },
  ];

  // Phones swap the short names in (the frame's fit steps), so the counts
  // always show; past that the tabs scroll, never cut to stubs.
  const tabLabel = (full: string, short: string, count: number) => (
    <>
      <span className="dp-frame-tab-full">{full}</span>
      <span className="dp-frame-tab-short">{short}</span>{' '}
      <span className="tabular-nums text-white/65">{count}</span>
    </>
  );
  const tabs = [
    { value: 'all' as const, label: tabLabel(t('all'), t('all'), counts.all) },
    {
      value: 'finals' as const,
      label: tabLabel(t('nationalFinals'), t('short.finals'), counts.finals),
    },
    {
      value: 'internal' as const,
      label: tabLabel(t('internal'), t('short.internal'), counts.internal),
    },
    {
      value: 'withdrawn' as const,
      label: tabLabel(t('withdrawn'), t('short.withdrawn'), counts.withdrawn),
    },
  ];
  const addFinalButton = (
    <button
      type="button"
      onClick={() => openAddNationalFinal()}
      disabled={working}
      className="dp-season-board-add flex h-10 items-center gap-1.5 self-start rounded-xl px-3.5 text-[13px] font-bold"
    >
      <Plus className="size-[18px] flex-none" aria-hidden="true" />
      {t('addFinal')}
    </button>
  );

  return (
    <FramedModal
      isOpen
      onClose={close}
      title={season.name}
      overlayClassName="!z-[1003]"
      widthClassName="2cols:!w-[min(100%,1040px)] 2cols:!max-w-[1040px]"
      heightClassName="2cols:!h-[calc(100dvh-140px)] 2cols:!max-h-[740px] 2cols:!min-h-[420px]"
      tabs={{ items: tabs, value: tab, onChange: setTab, placement: 'stack' }}
    >
      <div className="dp-season-board flex flex-col gap-2.5 pb-4">
        <div className="flex min-h-10 items-center gap-2">
          <h3 className="min-w-0 flex-1 text-[15px] font-extrabold tracking-[-0.01em]">
            {t('summary', {
              countries: facts.countries,
              decided: facts.decided,
              standIns: facts.countries - facts.decided,
            })}
          </h3>
          {progress && (
            <Button
              variant="surface"
              size="md"
              className="!h-10 px-3.5 dp-act--quiet flex-none"
              onClick={() => {
                stopRef.current = true;
              }}
            >
              {t('stop')}
            </Button>
          )}
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={!!bulkAnchor}
            aria-live="polite"
            disabled={working}
            onClick={(e) => {
              const target = e.currentTarget;

              setBulkAnchor((v) => (v ? null : target));
            }}
            className={`dp-act ${
              bulkAnchor ? 'is-on' : ''
            } flex h-10 flex-none items-center gap-2 rounded-xl pl-3 pr-2.5 text-[13.5px] font-extrabold normal-case`}
          >
            {progress
              ? t('progress', { done: progress.done, total: progress.total })
              : working
              ? t('working')
              : t('forEvery')}
            <ChevronDown
              className="size-4 flex-none text-white/70"
              aria-hidden="true"
            />
          </button>
          <AnchoredMenu
            open={!!bulkAnchor}
            anchor={bulkAnchor}
            onClose={() => setBulkAnchor(null)}
            items={bulkItems}
            placement="bottom-end"
            minWidth={300}
          />
        </div>
        {/* The help until a bulk change; then that change, with Undo. */}
        {line ? (
          <p className="flex flex-wrap items-center gap-x-2 text-[12.5px] font-semibold leading-[1.45] text-white">
            <span>{line.text}</span>
            {line.undo && (
              <button
                type="button"
                disabled={working}
                className="font-bold text-accent underline-offset-2 hover:underline disabled:opacity-50"
                onClick={() => {
                  const { undo } = line;

                  void run(async () => {
                    await undo?.();
                    setLine(null);
                  });
                }}
              >
                {t('undo')}
              </button>
            )}
          </p>
        ) : (
          <p className="text-[12.5px] font-semibold leading-[1.45] text-white/70">
            {t('help')}
          </p>
        )}

        {shown.length === 0 ? (
          tab === 'finals' ? (
            <div className="flex flex-col items-start gap-3 py-6">
              <p className="text-[14px] font-semibold text-white/70">
                {t('noFinals')}
              </p>
              {addFinalButton}
            </div>
          ) : (
            <p className="py-10 text-center text-[14px] font-semibold text-white/70">
              {t('empty')}
            </p>
          )
        ) : (
          <ul className="grid grid-cols-1 gap-x-7 gap-y-3 md:grid-cols-2">
            {shown.map((code) => (
              <CountryRow
                key={code}
                season={season}
                code={code}
                name={countries.get(code)?.name ?? code}
                officialSong={officialSongs[code]}
                editionSong={edition[code]}
                disabled={working}
                onType={() => setTyping(code)}
                onChooseSelection={() => setChoosing(code)}
                onSendAnother={() => setSending(code)}
                run={rowRun}
              />
            ))}
          </ul>
        )}
        {tab === 'finals' && shown.length > 0 && addFinalButton}
      </div>

      <TypeEntryDialog
        season={season}
        code={typing}
        name={typing ? countries.get(typing)?.name ?? typing : ''}
        current={typing ? season.countries[typing]?.entry : undefined}
        onClose={() => setTyping(null)}
      />
      <SelectionDialog
        season={season}
        code={choosing}
        name={choosing ? countries.get(choosing)?.name ?? choosing : ''}
        onClose={() => setChoosing(null)}
      />
      <SendAnotherDialog
        season={season}
        code={sending}
        name={sending ? countries.get(sending)?.name ?? sending : ''}
        onClose={() => setSending(null)}
      />
    </FramedModal>
  );
};

const CountryRow: React.FC<{
  season: ContestSeason;
  code: string;
  name: string;
  officialSong?: EntrySong;
  editionSong?: EntrySong;
  disabled: boolean;
  onType: () => void;
  onChooseSelection: () => void;
  onSendAnother: () => void;
  run: (work: () => Promise<unknown>) => Promise<void>;
}> = ({
  season,
  code,
  name,
  officialSong,
  editionSong,
  disabled,
  onType,
  onChooseSelection,
  onSendAnother,
  run,
}) => {
  const t = useTranslations('seasons.board');
  const tRow = useTranslations('seasons.row');
  const look = useBoardRowLook();
  const country = season.countries[code];
  const final = finalOf(season, country);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [rerollAnchor, setRerollAnchor] = useState<HTMLElement | null>(null);
  const [options, setOptions] = useState<EntrySong[]>([]);

  const resolved = seasonEntryFor({
    stored: country,
    official: officialSong,
    edition: editionSong,
  });
  // After a made-up or typed song: the official (else the edition's) one
  // is a tap away.
  const real = restorableRealSong({
    stored: country,
    official: officialSong,
    edition: editionSong,
  });
  const restoreItems: AnchoredMenuEntry[] = real
    ? [
        'hr',
        {
          label: t('useReal'),
          description: songText(real.song),
          icon: <RotateCcw className="size-4" />,
          onClick: () =>
            void run(() =>
              setCountryEntry(code, { ...real.song }, real.source),
            ),
        },
      ]
    : [];
  const fromWinner =
    country.entrySource === 'season' &&
    !!final?.winner &&
    country.entry?.sourceEntryCode === final.winner.code;
  const sourceWord = fromWinner
    ? t('source.winner')
    : t(`source.${resolved.source}`);

  const line = (() => {
    if (country.selection === 'withdrawn')
      return t('withdrawnLine', {
        contest: mainOf(season) ? contestTitle(mainOf(season)!) : season.name,
      });
    const sends = resolved.entry ? songText(resolved.entry) : t('noSong');

    if (country.selection === 'national-final' && !final)
      return `${sends}, ${t('notSetUp')}`;

    return sends;
  })();
  const finalLine =
    country.selection === 'national-final' && final
      ? final.winner
        ? contestTitle(final)
        : t('finalLine', {
            final: contestTitle(final),
            state:
              final.currentStageIndex === undefined
                ? tRow('notStarted')
                : final.stageNames[final.currentStageIndex],
          })
      : null;

  const openReroll = async (anchor: HTMLElement) => {
    const pools = await loadSongPools();
    const seed = `${Date.now()}`;
    const taken = new Set<string>();

    // Three to pick from and a fourth for "At random", never one of them.
    setOptions(
      [0, 1, 2, 3].map((i) =>
        makeUpEntrySong(pools, code, createRng(`${seed}:${code}:${i}`), taken),
      ),
    );
    setRerollAnchor(anchor);
  };

  const pickMadeUp = (song: EntrySong) =>
    run(() => setCountryEntry(code, song, 'made-up'));

  const openFinal = () =>
    final
      ? run(async () => {
          await switchToSeasonContest(final._id);
          useSeasonUiStore.setState({ board: false });
        })
      : Promise.resolve(openAddNationalFinal(code));

  // How the country picks its entry, named on its own button: a choice with
  // consequences, so it opens a dialog of three rows that say what each
  // means.
  const way =
    country.selection === 'withdrawn'
      ? t('withdrawn')
      : country.selection === 'national-final'
      ? t('nationalFinal')
      : t('short.internal');
  const howLabel = t('howPicksNow', {
    country: name,
    way: country.selection === 'internal' ? t('internalSelection') : way,
  });
  // A national final's actions besides Open.
  const finalItems: AnchoredMenuEntry[] = final
    ? [
        {
          label: t('quickResult'),
          icon: <SkipForward className="size-4" />,
          disabled: !!final.winner,
          onClick: () =>
            void run(() => quickResultForSeasonContests([final._id])),
        },
        {
          label: t('sendAnother'),
          description: t('sendAnotherHint', { final: final.name }),
          icon: <RefreshCw className="size-4" />,
          onClick: onSendAnother,
        },
      ]
    : [];

  return (
    <li className="dp-season-row flex min-w-0 flex-col gap-1">
      <div className="flex items-center gap-2">
        <div
          className={`dp-scoreboard-font bg-countryItem-juryBg text-countryItem-juryCountryText ${
            look.rounded ? 'rounded-full' : 'rounded-[3px]'
          } flex min-w-0 flex-1 items-center gap-[5px] md:gap-[6px] h-8 md:h-9 overflow-hidden ${
            country.selection === 'withdrawn' ? 'opacity-55' : ''
          }`}
          style={look.rowStyle}
        >
          <BoardFlag country={{ code, name }} look={look} />
          <span
            className={`flex-1 min-w-0 truncate font-bold ${
              look.uppercase
                ? 'uppercase text-[12px] 2cols:text-[12.5px]'
                : 'text-[13px]'
            } ${look.flagShape === 'none' ? 'pl-3' : ''}`}
          >
            {name}
          </span>
          <BoardCap look={look} />
        </div>
        {/* What this kind of selection does, then how it picks. */}
        {country.selection === 'internal' && (
          <Button
            variant="surface"
            size="md"
            className="!h-9 !w-9 flex-none"
            title={t('otherSongs', { country: name })}
            aria-label={t('otherSongs', { country: name })}
            Icon={<RefreshCw className="size-4" />}
            disabled={disabled}
            onClick={(e) => void openReroll(e.currentTarget)}
          />
        )}
        {country.selection === 'national-final' && (
          <span className="flex flex-none">
            <Button
              variant="surface"
              size="md"
              className={`!h-9 px-3 ${final ? '!rounded-r-none' : ''}`}
              disabled={disabled}
              onClick={() => void openFinal()}
            >
              {final ? t('open') : t('setUp')}
            </Button>
            {final && (
              <Button
                variant="surface"
                size="md"
                className="!h-9 !w-7 !rounded-l-none border-l border-[var(--hair)] !px-0"
                title={t('finalMenu', { final: contestTitle(final) })}
                aria-label={t('finalMenu', { final: contestTitle(final) })}
                aria-haspopup="menu"
                Icon={<ChevronDown className="size-4" />}
                disabled={disabled}
                onClick={(e) => {
                  const target = e.currentTarget;

                  setMenuAnchor((v) => (v ? null : target));
                }}
              />
            )}
          </span>
        )}
        {country.selection === 'withdrawn' && (
          <Button
            variant="surface"
            size="md"
            className="!h-9 px-3 dp-act--quiet flex-none"
            Icon={<Undo2 className="size-4" />}
            disabled={disabled}
            onClick={() => void run(() => setCountryWithdrawn(code, false))}
          >
            {t('undo')}
          </Button>
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={onChooseSelection}
          title={howLabel}
          aria-label={howLabel}
          aria-haspopup="dialog"
          className="dp-act flex h-9 w-9 flex-none items-center justify-center gap-1 rounded-xl text-[13px] font-bold normal-case 2cols:w-auto 2cols:min-w-[104px] 2cols:justify-between 2cols:pl-3 2cols:pr-2"
        >
          <ListChecks
            className="size-4 flex-none 2cols:hidden"
            aria-hidden="true"
          />
          <span className="hidden min-w-0 truncate 2cols:block">{way}</span>
          <ChevronDown
            className="hidden size-4 flex-none text-white/60 2cols:block"
            aria-hidden="true"
          />
        </button>
        <AnchoredMenu
          open={!!menuAnchor}
          anchor={menuAnchor}
          onClose={() => setMenuAnchor(null)}
          items={finalItems}
          placement="bottom-end"
          minWidth={260}
        />
        <AnchoredMenu
          open={!!rerollAnchor}
          anchor={rerollAnchor}
          onClose={() => setRerollAnchor(null)}
          placement="bottom-end"
          minWidth={260}
          items={[
            ...options.slice(0, 3).map((song) => ({
              label: songText(song),
              onClick: () => void pickMadeUp(song),
            })),
            'hr' as const,
            {
              label: t('atRandom'),
              icon: <Dice5 className="size-4" />,
              onClick: () => void pickMadeUp(options[3] ?? options[0]),
            },
            {
              label: t('typeOwn'),
              icon: <PencilLine className="size-4" />,
              onClick: onType,
            },
            ...restoreItems,
          ]}
        />
      </div>
      <p className="pl-1 text-[12.5px] font-semibold leading-[1.4] text-white/75">
        {finalLine && <span className="block text-white/60">{finalLine}</span>}
        <span className="text-white">{line}</span>
        {country.selection !== 'withdrawn' && resolved.entry && (
          <span className="text-white/55">, {sourceWord}</span>
        )}
      </p>
      {resolved.realEntryAnnounced && country.selection !== 'withdrawn' && (
        <p className="flex flex-wrap items-center gap-x-2 pl-1 text-[12.5px] font-semibold text-white">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full bg-accent flex-none"
          />
          {t('realEntry', { entry: songText(resolved.realEntryAnnounced) })}
          <button
            type="button"
            className="text-accent underline-offset-2 hover:underline"
            disabled={disabled}
            onClick={() =>
              void run(() =>
                setCountryEntry(
                  code,
                  { ...resolved.realEntryAnnounced },
                  'official',
                ),
              )
            }
          >
            {t('useIt')}
          </button>
        </p>
      )}
    </li>
  );
};

/** Type your own artist and song for an internal selection. */
const TypeEntryDialog: React.FC<{
  season: ContestSeason;
  code: string | null;
  name: string;
  current?: EntrySong;
  onClose: () => void;
}> = ({ season, code, name, current, onClose }) => {
  const t = useTranslations('seasons.board');
  const tc = useTranslations('common');
  const ids = useId();
  const [artist, setArtist] = useState('');
  const [song, setSong] = useState('');
  const [busy, setBusy] = useState(false);
  const [openFor, setOpenFor] = useState<string | null>(null);
  const main = mainOf(season);

  if (code && openFor !== code) {
    setOpenFor(code);
    setArtist(current?.artist ?? '');
    setSong(current?.song ?? '');
  }

  const close = () => {
    setOpenFor(null);
    onClose();
  };
  // Save waits for a change, and for at least an artist or a song.
  const canSave =
    !!(artist.trim() || song.trim()) &&
    (artist.trim() !== (current?.artist ?? '') ||
      song.trim() !== (current?.song ?? ''));

  const save = async () => {
    if (!code || !canSave) return;
    setBusy(true);
    try {
      await setCountryEntry(
        code,
        {
          ...(artist.trim() ? { artist: artist.trim() } : {}),
          ...(song.trim() ? { song: song.trim() } : {}),
        },
        'season',
      );
      close();
    } catch {
      toast.error(t('failed'));
    } finally {
      setBusy(false);
    }
  };
  // Enter in either field saves (two fields and no submit button: the
  // browser wouldn't).
  const onEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void save();
    }
  };

  return (
    <SeasonDialog
      isOpen={!!code}
      onClose={close}
      title={t('typeTitle', { country: name })}
      subtitle={t('typeSubtitle', {
        country: name,
        contest: main ? contestTitle(main) : season.name,
      })}
      quiet={{ label: tc('cancel'), onClick: close }}
      cta={{
        label: t('save'),
        onClick: () => void save(),
        disabled: !canSave,
        isLoading: busy,
      }}
    >
      <div className="flex flex-col gap-2.5">
        <Field label={t('artist')} htmlFor={`${ids}-artist`}>
          <input
            id={`${ids}-artist`}
            className={INPUT_CLASS}
            value={artist}
            maxLength={100}
            autoComplete="off"
            onChange={(e) => setArtist(e.target.value)}
            onKeyDown={onEnter}
          />
        </Field>
        <Field label={t('song')} htmlFor={`${ids}-song`}>
          <input
            id={`${ids}-song`}
            className={INPUT_CLASS}
            value={song}
            maxLength={100}
            autoComplete="off"
            onChange={(e) => setSong(e.target.value)}
            onKeyDown={onEnter}
          />
        </Field>
      </div>
    </SeasonDialog>
  );
};

type Selection = SeasonCountry['selection'];

/**
 * How a country picks its entry, from its row's ⋯: three rows that say
 * what each means. Picking a national final the country doesn't have yet
 * goes on to set it up.
 */
const SelectionDialog: React.FC<{
  season: ContestSeason;
  code: string | null;
  name: string;
  onClose: () => void;
}> = ({ season, code, name, onClose }) => {
  const t = useTranslations('seasons.board');
  const tc = useTranslations('common');
  const ids = useId();
  const country = code ? season.countries[code] : undefined;
  const final = finalOf(season, country);
  const main = mainOf(season);
  const contest = main ? contestTitle(main) : season.name;
  const [picked, setPicked] = useState<Selection>('internal');
  const [openFor, setOpenFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (code && country && openFor !== code) {
    setOpenFor(code);
    setPicked(country.selection);
  }

  const close = () => {
    setOpenFor(null);
    onClose();
  };
  const goesToSetUp = picked === 'national-final' && !final;
  const unchanged = picked === country?.selection && !goesToSetUp;

  const apply = async () => {
    if (!code || !country) return;
    setBusy(true);
    try {
      if (picked === 'withdrawn') {
        if (country.selection !== 'withdrawn')
          await setCountryWithdrawn(code, true);
      } else {
        if (country.selection === 'withdrawn')
          await setCountryWithdrawn(code, false);
        await setCountrySelection(code, picked);
      }
      close();
      if (goesToSetUp) openAddNationalFinal(code);
    } catch {
      toast.error(t('failed'));
    } finally {
      setBusy(false);
    }
  };

  const rows: Array<{ value: Selection; title: string; hint: string }> = [
    {
      value: 'internal',
      title: t('internalSelection'),
      hint: t('selection.internalHint'),
    },
    {
      value: 'national-final',
      title: t('nationalFinal'),
      hint: final
        ? t('selection.finalHintSet', { final: contestTitle(final), contest })
        : t('selection.finalHint', { contest }),
    },
    {
      value: 'withdrawn',
      title: t('withdrawn'),
      hint: final
        ? t('selection.withdrawnHintFinal', { contest })
        : t('selection.withdrawnHint', { contest }),
    },
  ];

  return (
    <SeasonDialog
      isOpen={!!code && !!country}
      onClose={close}
      title={t('howPicks', { country: name })}
      quiet={{ label: tc('cancel'), onClick: close }}
      cta={{
        label: goesToSetUp ? t('selection.setUp') : t('save'),
        onClick: () => void apply(),
        disabled: unchanged,
        isLoading: busy,
      }}
    >
      <div role="radiogroup" className="flex flex-col gap-2">
        {rows.map((row) => (
          <ChoiceRow
            key={row.value}
            type="radio"
            name={`${ids}-selection`}
            checked={picked === row.value}
            onChange={() => setPicked(row.value)}
            title={row.title}
            hint={row.hint}
          />
        ))}
      </div>
    </SeasonDialog>
  );
};

/** Send another entry: any entry of the country's national final. */
const SendAnotherDialog: React.FC<{
  season: ContestSeason;
  code: string | null;
  name: string;
  onClose: () => void;
}> = ({ season, code, name, onClose }) => {
  const t = useTranslations('seasons.board');
  const tc = useTranslations('common');
  const ids = useId();
  const country = code ? season.countries[code] : undefined;
  const final = finalOf(season, country);
  const [entries, setEntries] = useState<
    Array<{ code: string; artist?: string; song?: string }>
  >([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (final && loadedFor !== final._id) {
    setLoadedFor(final._id);
    setPicked(country?.entry?.sourceEntryCode ?? null);
    void seasonContestSnapshot(final._id).then((snapshot) => {
      if (!snapshot) return;
      const all = new Set<string>();

      snapshot.setup.stages.forEach((s) =>
        s.participants.forEach((p) => all.add(p)),
      );
      setEntries(
        [...all].map((entryCode) => ({
          code: entryCode,
          ...entryOf(snapshot, entryCode),
        })),
      );
    });
  }

  const close = () => {
    setLoadedFor(null);
    setEntries([]);
    onClose();
  };

  const send = async () => {
    if (!code || !final || !picked) return;
    setBusy(true);
    try {
      const snapshot = await seasonContestSnapshot(final._id);
      const entry = snapshot ? entryOf(snapshot, picked) : undefined;

      if (entry) await setCountryEntry(code, entry, 'season');
      close();
    } catch {
      toast.error(t('failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SeasonDialog
      isOpen={!!code && !!final}
      onClose={close}
      title={t('sendTitle')}
      subtitle={
        final
          ? t('sendSubtitle', { final: final.name, country: name })
          : undefined
      }
      quiet={{ label: tc('cancel'), onClick: close }}
      cta={{
        label: t('send'),
        onClick: () => void send(),
        disabled: !picked,
        isLoading: busy,
      }}
    >
      <div className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
        {entries.map((entry) => (
          <ChoiceRow
            key={entry.code}
            type="radio"
            name={`${ids}-entry`}
            checked={picked === entry.code}
            onChange={() => setPicked(entry.code)}
            title={entry.artist ?? entry.code}
            hint={entry.song}
          />
        ))}
      </div>
    </SeasonDialog>
  );
};

export default CountriesBoard;
