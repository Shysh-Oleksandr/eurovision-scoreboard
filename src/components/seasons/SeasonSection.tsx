'use client';

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Image as ImageIcon,
  Link2,
  MoreHorizontal,
  PencilLine,
  Plus,
  Trash2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import Image from 'next/image';

import {
  openAddNationalFinal,
  openCountriesBoard,
  openDeleteSeason,
  openSeasonDetails,
  openSeasonShareImage,
} from './seasonUiStore';
import { useSeasonChanges } from './useSeasonChanges';

import { useOfficialLineupsQuery } from '@/api/lineupLibrary';
import AnchoredMenu from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import { toastWithAction } from '@/components/common/ToastBody';
import { getFlagPath } from '@/helpers/getFlagPath';
import { buildShareUrl } from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { addLibraryFinals, undoLibraryFinals } from '@/seasons/libraryFinals';
import { switchToSeasonContest } from '@/seasons/seasonActions';
import {
  availableLibraryFinals,
  contestTitle,
  finalTiles,
  mainOf,
  seasonFacts,
  seasonLogo,
} from '@/seasons/seasonFacts';
import { useSeasonStore } from '@/seasons/seasonStore';
import { type ContestSeason, isLocalId } from '@/seasons/types';
import { useIsOffline } from '@/state/connectivityStore';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { getHostingCountryLogo } from '@/theme/hosting';

/** The header line: the fact beside the name, else under it. */
const HEADER_STEPS = [{ fact: 'inline' }, { fact: 'below' }] as const;

/** How far ‹ › scroll: two tiles. */
const STEP_TILES = 2;

/**
 * The season while it's open, under the contest card (spec §4, mock 02 §2):
 * a header line with its name, one fact and ⋯, then a row of its contests
 * that scrolls sideways like the Calendar row. Tapping a tile saves the
 * open contest and switches, with no dialog.
 */
const SeasonSection: React.FC = () => {
  const season = useSeasonStore((state) => state.season);

  if (!season) return null;

  return (
    <section className="flex flex-col gap-2" aria-label={season.name}>
      <SeasonHeader season={season} />
      <SeasonRow season={season} />
    </section>
  );
};

const SeasonHeader: React.FC<{ season: ContestSeason }> = ({ season }) => {
  const t = useTranslations('seasons');
  const ref = useRef<HTMLDivElement>(null);
  const step =
    HEADER_STEPS[
      useFitStep(ref, HEADER_STEPS, { targets: '.dp-season-head-text' })
    ];
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const main = mainOf(season);
  const facts = seasonFacts(season);

  // Always the season's progress: where it's saved is the contest card's
  // line, said once (signed out too).
  const fact =
    facts.finals === 0
      ? t('header.noFinals')
      : t('header.finals', {
          finished: facts.finishedFinals,
          total: facts.finals,
        });
  const logo = seasonLogo(season.logoUrl, main?.hostingCountryCode);

  return (
    <div
      ref={ref}
      className="dp-season-head flex items-center gap-2.5 min-w-0"
      {...fitStepAttributes(step)}
    >
      <Image
        src={logo.logo}
        alt=""
        width={28}
        height={28}
        unoptimized
        className={`flex-none rounded-sm ${
          logo.isExisting ? 'size-7' : 'w-7 h-[21px] object-cover'
        }`}
        onError={(e) => {
          e.currentTarget.src = getFlagPath('ww');
        }}
      />
      <p className="dp-season-head-text min-w-0 flex-1 text-[14px] 2cols:text-[15px] leading-[1.3]">
        <span className="font-extrabold tracking-[-0.01em]">{season.name}</span>
        <span className="dp-season-fact font-semibold text-white/70">
          <span className="dp-season-comma">, </span>
          {fact}
        </span>
      </p>
      <Button
        variant="surface"
        size="md"
        className="!h-[34px] !w-[34px] flex-none dp-act--quiet"
        title={t('header.menu')}
        aria-label={t('header.menu')}
        Icon={<MoreHorizontal className="size-[18px]" />}
        onClick={(e) => {
          const target = e.currentTarget;

          setMenuAnchor((prev) => (prev ? null : target));
        }}
      />
      <AnchoredMenu
        open={!!menuAnchor}
        anchor={menuAnchor}
        onClose={() => setMenuAnchor(null)}
        placement="bottom-end"
        ariaLabel={t('header.menu')}
        items={[
          {
            label: t('header.editDetails'),
            icon: <PencilLine className="size-4" />,
            onClick: openSeasonDetails,
          },
          {
            label: t('header.countries'),
            icon: <Globe2 className="size-4" />,
            onClick: openCountriesBoard,
          },
          {
            label: t('library.shareImage'),
            icon: <ImageIcon className="size-4" />,
            onClick: () => openSeasonShareImage(season._id),
          },
          ...(season.isPublic && !isLocalId(season._id)
            ? [
                {
                  label: t('card.copyLink'),
                  icon: <Link2 className="size-4" />,
                  onClick: () => {
                    void navigator.clipboard.writeText(
                      buildShareUrl({ season: season._id }),
                    );
                    toast.success(t('card.copied'));
                  },
                },
              ]
            : []),
          'hr',
          {
            label: t('header.delete'),
            icon: <Trash2 className="size-4" />,
            variant: 'danger',
            onClick: () => openDeleteSeason(season._id),
          },
        ]}
      />
    </div>
  );
};

const SeasonRow: React.FC<{ season: ContestSeason }> = ({ season }) => {
  const t = useTranslations('seasons');
  const openContestId = useSeasonStore((state) => state.openContestId);
  const switchingTo = useSeasonStore((state) => state.switchingTo);
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const white2026 = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );
  const changes = useSeasonChanges();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  // Started from the empty row: it says what it's doing until it's done.
  const [filling, setFilling] = useState(false);
  const tiles = filling ? [] : finalTiles(season);
  const main = mainOf(season);
  const facts = seasonFacts(season);

  const syncEdges = useCallback(() => {
    const el = scrollRef.current;

    if (!el) return;
    const start = el.scrollLeft > 2;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;

    setEdges((prev) =>
      prev.start === start && prev.end === end ? prev : { start, end },
    );
  }, []);

  useEffect(() => {
    const el = scrollRef.current;

    if (!el) return undefined;
    syncEdges();
    const observer = new ResizeObserver(syncEdges);

    observer.observe(el);
    el.addEventListener('scroll', syncEdges, { passive: true });

    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', syncEdges);
    };
  }, [syncEdges, tiles.length]);

  // The open contest's tile in sight after a switch.
  useEffect(() => {
    scrollRef.current
      ?.querySelector<HTMLElement>('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [openContestId]);

  const scrollBy = (direction: 1 | -1) => {
    const el = scrollRef.current;
    const tile = el?.querySelector<HTMLElement>('.dp-cal-card');

    if (!el || !tile) return;
    el.scrollBy({
      left: direction * (tile.offsetWidth + 8) * STEP_TILES,
      behavior: 'smooth',
    });
  };

  const open = (id: string) => {
    switchToSeasonContest(id).catch((error: Error) =>
      toast.error(
        error?.message === 'missing_device_contest'
          ? t('row.notOnDevice')
          : t('row.switchFailed'),
      ),
    );
  };

  const countryName = (code: string) =>
    getAllCountries().find((c) => c.code === code)?.name ?? code;

  // The box says something or stays empty, like the points box before
  // points: "3/7" while it runs, ✓ once it has a winner.
  const mainBox = (() => {
    if (!main) return '';
    if (main.winner) return <Check className="size-5" aria-hidden="true" />;
    if (main.currentStageIndex === undefined) return '';

    return `${main.currentStageIndex + 1}/${main.stageNames.length}`;
  })();
  const standIns = facts.countries - facts.decided;
  const mainState = main?.winner
    ? changes.length > 0
      ? t('row.entriesChanged')
      : t('row.finished')
    : facts.decided === 0
    ? t('row.allStandIns', { count: standIns })
    : standIns === 0
    ? t('row.allChosen', { count: facts.decided })
    : t('row.chosen', { decided: facts.decided, standIns });

  return (
    <div className="dp-cal-row">
      <button
        type="button"
        className="dp-cal-nav"
        data-side="start"
        aria-label={t('row.earlier')}
        aria-hidden={!edges.start}
        tabIndex={edges.start ? 0 : -1}
        onClick={() => scrollBy(-1)}
      >
        <ChevronLeft className="size-[18px]" aria-hidden="true" />
      </button>
      <div
        ref={scrollRef}
        className="dp-cal-scroll"
        role="list"
        aria-label={t('row.label')}
        data-fade-start={edges.start || undefined}
        data-fade-end={edges.end || undefined}
      >
        <div role="listitem" className="flex flex-none">
          <button
            type="button"
            onClick={openCountriesBoard}
            className="dp-cal-tile flex items-center gap-2 pl-[13px] pr-[15px] 2cols:gap-[11px] 2cols:pl-[15px] 2cols:pr-[18px]"
          >
            <Globe2
              className="size-4 flex-none text-accent 2cols:size-[22px]"
              aria-hidden="true"
            />
            <span className="text-left">
              <span className="block whitespace-nowrap text-[14.5px] font-extrabold tracking-[-0.01em] 2cols:text-[15px]">
                {t('row.countries')}
              </span>
              <span className="mt-0.5 block whitespace-nowrap text-[12.5px] font-semibold text-white/70">
                {facts.countries}
              </span>
            </span>
          </button>
        </div>

        {main && (
          <div role="listitem" className="flex flex-none">
            <SeasonTile
              name={contestTitle(main)}
              state={mainState}
              accentState={!!main.winner && changes.length > 0}
              logo={getHostingCountryLogo(
                main.hostingCountryCode,
                true,
                white2026,
              )}
              box={mainBox}
              current={openContestId === main._id}
              busy={switchingTo === main._id}
              onOpen={() => open(main._id)}
            />
          </div>
        )}

        {tiles.map((tile) => {
          const heart = getHostingCountryLogo(tile.code, true, white2026);
          const name = tile.contest
            ? contestTitle(tile.contest)
            : countryName(tile.code);
          const stage =
            tile.contest?.currentStageIndex !== undefined
              ? tile.contest.stageNames[tile.contest.currentStageIndex]
              : undefined;
          const state =
            tile.state === 'withdrawn'
              ? t('row.withdrawn')
              : tile.state === 'unset'
              ? t('row.notSetUp')
              : tile.state === 'finished'
              ? tile.contest?.winner?.name ?? t('row.finished')
              : stage ?? t('row.notStarted');
          // Every entry of a national final carries its country's flag, so
          // a finished one gets ✓ rather than a flag that says nothing.
          const box =
            tile.state === 'finished' ? (
              <Check className="size-5" aria-hidden="true" />
            ) : tile.state === 'progress' &&
              tile.contest?.currentStageIndex !== undefined ? (
              `${tile.contest.currentStageIndex + 1}/${
                tile.contest.stageNames.length
              }`
            ) : (
              ''
            );

          return (
            <div key={tile.code} role="listitem" className="flex flex-none">
              <SeasonTile
                name={name}
                state={state}
                fadeKey={`${tile.state}:${tile.contest?.winner?.code ?? ''}`}
                logo={heart}
                box={box}
                dim={tile.state === 'withdrawn'}
                current={!!tile.contest && openContestId === tile.contest._id}
                busy={!!tile.contest && switchingTo === tile.contest._id}
                onOpen={() =>
                  tile.contest
                    ? open(tile.contest._id)
                    : openAddNationalFinal(tile.code)
                }
              />
            </div>
          );
        })}

        {tiles.length === 0 && (
          <EmptyRow
            season={season}
            filling={filling}
            onFillingChange={setFilling}
          />
        )}

        <div role="listitem" className="flex flex-none">
          <button
            type="button"
            onClick={() => openAddNationalFinal()}
            disabled={filling}
            className="dp-cal-add dp-season-add flex items-center gap-1.5 !w-auto px-3.5 text-[13px] font-bold disabled:opacity-50"
            aria-label={t('row.addFinalLabel')}
          >
            <Plus className="size-[18px] flex-none" aria-hidden="true" />
            <span className="whitespace-nowrap">{t('row.addFinal')}</span>
          </button>
        </div>
      </div>
      <button
        type="button"
        className="dp-cal-nav"
        data-side="end"
        aria-label={t('row.later')}
        aria-hidden={!edges.end}
        tabIndex={edges.end ? 0 : -1}
        onClick={() => scrollBy(1)}
      >
        <ChevronRight className="size-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
};

/**
 * No national finals yet: what the row is for and, when the library has
 * official ones for this year, a quiet link that adds them all (the
 * countries board's "Use the library's national finals"). It's an offer,
 * never a step: + National final stays beside it.
 */
const EmptyRow: React.FC<{
  season: ContestSeason;
  filling: boolean;
  onFillingChange: (filling: boolean) => void;
}> = ({ season, filling, onFillingChange }) => {
  const t = useTranslations('seasons');
  const lineups = useOfficialLineupsQuery(season.year);
  const offline = useIsOffline();
  const adding = useSeasonStore((state) => state.addingFinals);
  const finals = availableLibraryFinals(season, lineups.data ?? []);

  const addFromLibrary = async () => {
    onFillingChange(true);
    try {
      const added = await addLibraryFinals(finals);

      if (added.length > 0) {
        toastWithAction({
          message: t('board.addedLine', { count: added.length }),
          action: t('board.undo'),
          doneLabel: t('row.undone'),
          onAction: () => undoLibraryFinals(season._id, added),
        });
      }
    } catch {
      toast.error(t('board.failed'));
    } finally {
      onFillingChange(false);
    }
  };

  return (
    <div
      role="listitem"
      className="flex min-w-[340px] max-w-[360px] flex-1 flex-col items-start justify-center px-1 text-[12.5px] font-semibold leading-[1.35] text-white/70"
    >
      {filling && adding ? (
        <p>{t('row.addingLibrary', { count: adding })}</p>
      ) : (
        <>
          <p>{t('row.empty')}</p>
          {finals.length > 0 && !offline && (
            <button
              type="button"
              disabled={!!adding}
              onClick={() => void addFromLibrary()}
              className="-mb-1 py-1 text-left font-bold text-accent underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60"
            >
              {t('row.useLibrary', { count: finals.length })}
            </button>
          )}
        </>
      )}
    </div>
  );
};

/** A contest's tile: the Calendar card (heart, name, state line, a box on the right). */
const SeasonTile: React.FC<{
  name: string;
  state: string;
  /** What the state line and box show; a change crossfades them. */
  fadeKey?: string;
  logo: { logo: string; isExisting: boolean };
  box: React.ReactNode;
  current: boolean;
  busy?: boolean;
  dim?: boolean;
  accentState?: boolean;
  onOpen: () => void;
}> = ({
  name,
  state,
  fadeKey,
  logo,
  box,
  current,
  busy,
  dim,
  accentState,
  onOpen,
}) => (
  <button
    type="button"
    onClick={onOpen}
    aria-current={current ? 'true' : undefined}
    aria-busy={busy || undefined}
    className={`dp-cal-card dp-season-tile ${dim ? 'opacity-55' : ''}`}
  >
    <Image
      src={logo.logo}
      alt=""
      width={32}
      height={32}
      unoptimized
      className={`ml-[11px] mr-2.5 flex-none self-center 2cols:ml-3 2cols:mr-[11px] ${
        logo.isExisting
          ? 'size-7 2cols:size-8'
          : 'w-8 h-6 rounded-sm object-cover'
      }`}
      onError={(e) => {
        e.currentTarget.src = getFlagPath('ww');
      }}
    />
    <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px] pr-2.5 text-left">
      <span className="dp-cal-name text-[13px] font-extrabold leading-[1.2] tracking-[-0.01em] 2cols:text-[13.5px]">
        {name}
      </span>
      <span
        className={`flex items-center gap-1.5 truncate text-[11.5px] font-semibold 2cols:text-[12px] ${
          accentState ? 'text-white' : 'text-white/70'
        }`}
      >
        {accentState && (
          <span
            aria-hidden="true"
            className="w-[7px] h-[7px] rounded-full bg-accent flex-none"
          />
        )}
        <TileCrossfade fadeKey={fadeKey} className="min-w-0">
          <span className="block truncate">{state}</span>
        </TileCrossfade>
        {/* The box is drawn for the eye; its "3/7" is read here. */}
        {typeof box === 'string' && box && (
          <span className="sr-only">, {box}</span>
        )}
      </span>
    </span>
    {/* Nothing to say (not started, not set up): no box, and the state
        line gets its width. */}
    {box !== '' && (
      <span className="dp-cal-count" aria-hidden="true">
        <TileCrossfade fadeKey={fadeKey}>
          {typeof box === 'string' ? (
            <span className="whitespace-nowrap text-[18px] font-extrabold leading-none tracking-[-0.02em] 2cols:text-[20px]">
              {box}
            </span>
          ) : (
            box
          )}
        </TileCrossfade>
      </span>
    )}
  </button>
);

/**
 * Mock 02 §5: a national final's tile turns into its winner when the fan
 * comes back to the hub. The hub stays mounted while the show runs, so the
 * change is held until it shows again, then the old content fades out over
 * the new (none under reduced motion).
 */
const TileCrossfade: React.FC<{
  fadeKey?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ fadeKey, className = '', children }) => {
  const hubShown = useCountriesStore((state) => state.eventSetupModalOpen);
  const last = useRef({ key: fadeKey, node: children });
  const [fading, setFading] = useState<{
    node: React.ReactNode;
    id: number;
  } | null>(null);

  useLayoutEffect(() => {
    if (!hubShown) return;
    if (
      last.current.key !== fadeKey &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setFading({ node: last.current.node, id: Date.now() });
    }
    last.current = { key: fadeKey, node: children };
  }, [hubShown, fadeKey, children]);

  if (fadeKey === undefined) return <>{children}</>;

  return (
    <span className={`dp-season-xfade ${className}`}>
      {fading && (
        <span
          key={fading.id}
          className="dp-season-xfade-out"
          onAnimationEnd={() => setFading(null)}
        >
          {fading.node}
        </span>
      )}
      <span
        key={fadeKey}
        className={fading ? 'dp-season-xfade-in min-w-0' : 'min-w-0'}
      >
        {children}
      </span>
    </span>
  );
};

export default SeasonSection;
