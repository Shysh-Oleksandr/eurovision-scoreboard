'use client';

import {
  ChevronDown,
  Dice5,
  ExternalLink,
  MoreHorizontal,
  PencilLine,
  RefreshCw,
  SkipForward,
  Undo2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useMemo, useState } from 'react';

import SeasonDialog from './SeasonDialog';
import { openAddNationalFinal, useSeasonUiStore } from './seasonUiStore';

import {
  fetchOfficialLineup,
  useOfficialEntriesQuery,
  useOfficialLineupsQuery,
} from '@/api/lineupLibrary';
import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import ChoiceRow from '@/components/common/ChoiceRow';
import { InputField } from '@/components/common/InputField';
import FramedModal from '@/components/common/Modal/FramedModal';
import { BoardCap, BoardFlag } from '@/components/setup/hub/lineup/CountryTile';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import type { EntrySong } from '@/data/countries/entrySongs';
import { loadSongPools, makeUpEntrySong } from '@/data/songGenerator/generator';
import { toast } from '@/helpers/toast';
import { fromOfficialLineup } from '@/seasons/nationalFinalSetups';
import {
  addNationalFinal,
  currentLineupCodes,
  entryOf,
  seasonContestCopy,
  seasonContestSnapshot,
  setCountryEntries,
  setCountryEntry,
  setCountrySelection,
  setCountryWithdrawn,
  switchToSeasonContest,
} from '@/seasons/seasonActions';
import { snapshotLineupCodes } from '@/seasons/seasonCountries';
import {
  contestTitle,
  finalOf,
  isDecided,
  mainOf,
  seasonFacts,
} from '@/seasons/seasonFacts';
import { quickResultForSeasonContests } from '@/seasons/seasonQuickResult';
import { useSeasonStore } from '@/seasons/seasonStore';
import { seasonEntryFor } from '@/seasons/songResolver';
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
  const [working, setWorking] = useState(false);
  const [typing, setTyping] = useState<string | null>(null);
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
  const libraryFinals = (lineups.data ?? []).filter((l) => {
    const country = season.countries[l.countryCode];

    return country && country.selection !== 'withdrawn' && !country.contestId;
  });

  const run = async (work: () => Promise<unknown>) => {
    setWorking(true);
    try {
      await work();
    } catch {
      toast.error(t('failed'));
    } finally {
      setWorking(false);
    }
  };

  const makeUpForUndecided = () =>
    run(async () => {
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
    });

  const startFromLibrary = () =>
    run(async () => {
      const main = await seasonContestCopy(season.mainContestId);

      for (const summary of libraryFinals) {
        const lineupCopy = await fetchOfficialLineup(summary._id);
        const start = fromOfficialLineup(lineupCopy, {
          themeId: main?.meta.themeId,
          standardThemeId: main?.meta.standardThemeId,
        });

        await addNationalFinal(summary.countryCode, start.meta, start.snapshot);
      }
    });

  const quickAll = () =>
    run(() =>
      quickResultForSeasonContests(
        facts.unfinishedFinals.map((c) => c.contestId!),
      ),
    );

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

  const tabs = [
    { value: 'all' as const, label: `${t('all')} ${counts.all}` },
    {
      value: 'finals' as const,
      label: `${t('nationalFinals')} ${counts.finals}`,
    },
    {
      value: 'internal' as const,
      label: `${t('internal')} ${counts.internal}`,
    },
    {
      value: 'withdrawn' as const,
      label: `${t('withdrawn')} ${counts.withdrawn}`,
    },
  ];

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
            })}
          </h3>
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={!!bulkAnchor}
            disabled={working}
            onClick={(e) => {
              const target = e.currentTarget;

              setBulkAnchor((v) => (v ? null : target));
            }}
            className={`dp-act ${
              bulkAnchor ? 'is-on' : ''
            } flex h-10 flex-none items-center gap-2 rounded-xl pl-3 pr-2.5 text-[13.5px] font-extrabold normal-case`}
          >
            {working ? t('working') : t('forEvery')}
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
        <p className="text-[12.5px] font-semibold leading-[1.45] text-white/70">
          {t('help')}
        </p>

        {shown.length === 0 ? (
          <p className="py-10 text-center text-[14px] font-semibold text-white/70">
            {t('empty')}
          </p>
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
                onSendAnother={() => setSending(code)}
                run={run}
              />
            ))}
          </ul>
        )}
      </div>

      <TypeEntryDialog
        code={typing}
        name={typing ? countries.get(typing)?.name ?? typing : ''}
        current={typing ? season.countries[typing]?.entry : undefined}
        onClose={() => setTyping(null)}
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

    setOptions(
      [0, 1, 2].map((i) =>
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

  const howItems: AnchoredMenuEntry[] = [
    { variant: 'header', label: t('howPicks', { country: name }) },
    {
      label: t('internalSelection'),
      checked: country.selection === 'internal',
      onClick: () =>
        void run(async () => {
          if (country.selection === 'withdrawn')
            await setCountryWithdrawn(code, false);
          await setCountrySelection(code, 'internal');
        }),
    },
    {
      label: t('nationalFinal'),
      checked: country.selection === 'national-final',
      onClick: () =>
        void run(async () => {
          if (country.selection === 'withdrawn')
            await setCountryWithdrawn(code, false);
          await setCountrySelection(code, 'national-final');
        }),
    },
    {
      label: t('withdraw', { country: name }),
      variant: 'danger',
      checked: country.selection === 'withdrawn',
      onClick: () =>
        void run(() =>
          setCountryWithdrawn(code, country.selection !== 'withdrawn'),
        ),
    },
  ];
  const kindItems: AnchoredMenuEntry[] =
    country.selection === 'national-final'
      ? [
          'hr',
          {
            label: final ? t('open') : t('setUp'),
            icon: <ExternalLink className="size-4" />,
            onClick: () => void openFinal(),
          },
          ...(final
            ? ([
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
              ] as AnchoredMenuEntry[])
            : []),
        ]
      : country.selection === 'internal'
      ? [
          'hr',
          {
            label: t('typeOwn'),
            icon: <PencilLine className="size-4" />,
            onClick: onType,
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
        <span className="hidden 2cols:inline-flex">
          {country.selection === 'internal' && (
            <Button
              variant="surface"
              size="md"
              className="!h-9 !w-9"
              title={t('otherSongs', { country: name })}
              aria-label={t('otherSongs', { country: name })}
              Icon={<RefreshCw className="size-4" />}
              disabled={disabled}
              onClick={(e) => void openReroll(e.currentTarget)}
            />
          )}
          {country.selection === 'national-final' && (
            <Button
              variant="surface"
              size="md"
              className="!h-9 px-3"
              disabled={disabled}
              onClick={() => void openFinal()}
            >
              {final ? t('open') : t('setUp')}
            </Button>
          )}
          {country.selection === 'withdrawn' && (
            <Button
              variant="surface"
              size="md"
              className="!h-9 px-3 dp-act--quiet"
              Icon={<Undo2 className="size-4" />}
              disabled={disabled}
              onClick={() => void run(() => setCountryWithdrawn(code, false))}
            >
              {t('undo')}
            </Button>
          )}
        </span>
        <Button
          variant="surface"
          size="md"
          className="!h-9 !w-9 dp-act--quiet"
          title={t('rowMenu', { country: name })}
          aria-label={t('rowMenu', { country: name })}
          Icon={<MoreHorizontal className="size-[18px]" />}
          disabled={disabled}
          onClick={(e) => {
            const target = e.currentTarget;

            setMenuAnchor((v) => (v ? null : target));
          }}
        />
        <AnchoredMenu
          open={!!menuAnchor}
          anchor={menuAnchor}
          onClose={() => setMenuAnchor(null)}
          items={[...howItems, ...kindItems]}
          placement="bottom-end"
          plainHeaders
          minWidth={260}
        />
        <AnchoredMenu
          open={!!rerollAnchor}
          anchor={rerollAnchor}
          onClose={() => setRerollAnchor(null)}
          placement="bottom-end"
          minWidth={260}
          items={[
            ...options.map((song) => ({
              label: songText(song),
              onClick: () => void pickMadeUp(song),
            })),
            'hr' as const,
            {
              label: t('atRandom'),
              icon: <Dice5 className="size-4" />,
              onClick: () => void pickMadeUp(options[0]),
            },
            {
              label: t('typeOwn'),
              icon: <PencilLine className="size-4" />,
              onClick: onType,
            },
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
  code: string | null;
  name: string;
  current?: EntrySong;
  onClose: () => void;
}> = ({ code, name, current, onClose }) => {
  const t = useTranslations('seasons.board');
  const tc = useTranslations('common');
  const ids = useId();
  const [artist, setArtist] = useState('');
  const [song, setSong] = useState('');
  const [busy, setBusy] = useState(false);
  const [openFor, setOpenFor] = useState<string | null>(null);

  if (code && openFor !== code) {
    setOpenFor(code);
    setArtist(current?.artist ?? '');
    setSong(current?.song ?? '');
  }

  const save = async () => {
    if (!code || !(artist.trim() || song.trim())) return;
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
      setOpenFor(null);
      onClose();
    } catch {
      toast.error(t('failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SeasonDialog
      isOpen={!!code}
      onClose={() => {
        setOpenFor(null);
        onClose();
      }}
      title={t('typeTitle', { country: name })}
      quiet={{
        label: tc('cancel'),
        onClick: () => {
          setOpenFor(null);
          onClose();
        },
      }}
      cta={{
        label: t('save'),
        onClick: () => void save(),
        disabled: !(artist.trim() || song.trim()),
        isLoading: busy,
      }}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <InputField
          id={`${ids}-artist`}
          label={t('artist')}
          inputProps={{
            value: artist,
            maxLength: 100,
            onChange: (e) => setArtist(e.target.value),
          }}
        />
        <InputField
          id={`${ids}-song`}
          label={t('song')}
          inputProps={{
            value: song,
            maxLength: 100,
            onChange: (e) => setSong(e.target.value),
          }}
        />
      </form>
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
