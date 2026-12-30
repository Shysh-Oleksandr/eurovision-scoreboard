'use client';
import { ArrowRight, ChartBar, ChevronDown, Dices, Share2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import dynamic from 'next/dynamic';

import { CountryQualificationItem } from '../qualification/CountryQualificationItem';

import { getScrollParent } from './BoardStage';
import CrossfadeFlag from './CrossfadeFlag';
import { mosaicTiles, seamed, useFlagMosaic } from './flagMosaic';
import Popover from './Popover';
import { HostingLogo } from './SimHeader';
import { useSimViewStore } from './simViewStore';
import { usePhaseResults } from './usePhaseResults';
import {
  QualifierPlaces,
  QualifiersState,
  useQualifierRandom,
} from './useQualifiers';
import { WindowFrame } from './VoterWindow';

import Button from '@/components/common/Button';
import { LOGO_LIMITS } from '@/contestLogo/model';
import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { BaseCountry } from '@/models';
import { playHaptic } from '@/native/haptics';
import NameCard from '@/sharedFlag/NameCard';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { ShortcutHint, useAriaKeyShortcuts } from '@/shortcuts/hints';
import { useShortcut } from '@/shortcuts/registry';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { playThemeSound } from '@/theme/playThemeSound';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

/*
 * Pick qualifiers mode in the column layout. The window shows the latest
 * qualifier the way the standard mode shows the voter; the split screen
 * splits it into the candidates; once the stage is over it becomes the
 * qualifiers' flags, the broadcast's closing shot.
 */

const FinalStatsModal = dynamic(() => import('../finalStats/FinalStatsModal'), {
  ssr: false,
});

const flagSrc = (country: BaseCountry) => getFlagPath(country, 'big-rectangle');

/**
 * "4 of 10 qualified": the caption under the window, the peek and the
 * stripe. With the places split by target stage, the target stage's own
 * count instead ("Grand Final, 4 of 10"): the latest qualifier's, or with
 * `next` (the split screen) the one the next pick goes to.
 */
export const useQualifiedCaption = (
  q: QualifiersState,
  focus: 'latest' | 'next' = 'latest',
) => {
  const t = useTranslations('simulation.view');
  const section =
    q.split && !q.isOver
      ? focus === 'next'
        ? q.activeSection
        : q.latestSection
      : undefined;

  if (section) {
    return `${section.stageName}, ${t('countOfTotal', {
      count: section.filled,
      total: section.size,
    })}`;
  }

  return t('qualifiedCount', { count: q.qualified.length, total: q.total });
};

// ---------------------------------------------------------------------------
// Split screen

/**
 * The split screen's candidates side by side, flush, like the broadcast's
 * green-room shots: tap one to qualify it. Mount one at a time (the window,
 * the sheet or the stripe's panel); it plays the theme's reveal sound and
 * the cards haptic as it appears.
 */
export const SplitTiles = ({
  candidates,
  className = '',
  small = false,
}: {
  candidates: BaseCountry[];
  className?: string;
  /** Phones and the stripe: smaller names. */
  small?: boolean;
}) => {
  const t = useTranslations('simulation');
  const pickQualifier = useScoreboardStore((state) => state.pickQualifier);
  const sharedFlag = useSharedFlag();
  const key = candidates.map((country) => country.code).join('|');
  const cuedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!key || cuedRef.current === key) return undefined;

    cuedRef.current = key;
    playHaptic({ id: 'qualifierCards', count: candidates.length });

    const id = window.setTimeout(() => playThemeSound('qualifierReveal'), 100);

    return () => window.clearTimeout(id);
  }, [key, candidates.length]);

  const grid =
    candidates.length === 4
      ? 'grid-cols-2 grid-rows-2'
      : candidates.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-2';

  return (
    <div
      role="group"
      aria-label={t('chooseCountryToQualify')}
      className={`dp-sim-tiles grid ${grid} ${className}`}
    >
      {candidates.map((country, index) => (
        <button
          key={country.code}
          type="button"
          onClick={() => pickQualifier(country.code)}
          className="dp-sim-tile dp-sim-tile-in group relative min-h-0 overflow-hidden text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          style={{ animationDelay: `${index * 90}ms` }}
        >
          {sharedFlag ? (
            <NameCard
              name={country.name}
              song={sharedFlag.songOf(country.code)?.song}
              className="group-hover:bg-[var(--p-800)]"
            />
          ) : (
            <>
              <img
                src={flagSrc(country)}
                onError={(e) => handleFlagError(e.currentTarget, country)}
                alt=""
                className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <span
                className={`dp-sim-tile-name absolute inset-x-0 bottom-0 truncate font-extrabold uppercase tracking-[-0.01em] text-white ${
                  small ? 'px-2 py-1.5 text-[11.5px]' : 'px-3 py-2 text-[13px]'
                }`}
              >
                {country.name}
              </span>
            </>
          )}
        </button>
      ))}
    </div>
  );
};

/**
 * The qualifiers' flags as a mosaic filling the box (`planFlagMosaic`): rows
 * (or columns) of flags, the fuller lines smaller, so every flag keeps a
 * landscape shape and no cell is left empty. In the order they were named.
 */
export const QualifiersFlagGrid = ({
  countries,
  className = '',
}: {
  countries: BaseCountry[];
  className?: string;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const mosaic = useFlagMosaic(ref, countries.length);
  const tiles = useMemo(() => mosaicTiles(mosaic), [mosaic]);

  return (
    <div ref={ref} aria-hidden="true" className={`dp-sim-tiles ${className}`}>
      <div className="relative size-full">
        {countries.map((country, index) => {
          const tile = tiles[index];

          if (!tile) return null;

          const x = seamed(tile.x, tile.width);
          const y = seamed(tile.y, tile.height);

          return (
            <img
              key={country.code}
              src={flagSrc(country)}
              onError={(e) => handleFlagError(e.currentTarget, country)}
              alt=""
              className="dp-sim-tile-in absolute object-cover"
              style={{
                left: x.start,
                width: x.size,
                top: y.start,
                height: y.size,
                animationDelay: `${index * 50}ms`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// The window (desktop column)

/**
 * Whether the window shows the qualifiers' flags: once the stage is over. Part
 * of the column, not a popup, so "Show qualifiers popup" doesn't hide it.
 * Never a wall of the same flag (docs/shared-flag.md).
 */
export const useShowsClosingGrid = (q: QualifiersState) => {
  const sharedFlag = useSharedFlag();

  return q.isOver && q.qualified.length > 0 && !sharedFlag;
};

export const QualifierWindow = ({
  q,
  className,
  windowClassName,
}: {
  q: QualifiersState;
  className?: string;
  windowClassName?: string;
}) => {
  const t = useTranslations('simulation');
  const showProgress = useGeneralStore(
    (state) => state.settings.shouldShowJuryVotingProgress,
  );
  const contestName = useGeneralStore((state) => state.settings.contestName);
  const caption = useQualifiedCaption(q);
  const nextCaption = useQualifiedCaption(q, 'next');
  const showsGrid = useShowsClosingGrid(q);
  const sharedFlag = useSharedFlag();
  const progress = showProgress && !q.isOver ? q.progress : undefined;
  const frame = { className, windowClassName, caption, progress };

  if (showsGrid) {
    return (
      <WindowFrame
        {...frame}
        sentenceTitle
        feature={
          <QualifiersFlagGrid
            countries={q.qualified}
            className="absolute inset-0"
          />
        }
        title={t('view.stageOver', { stage: q.stage?.name ?? '' })}
      />
    );
  }

  if (q.splitCandidates.length > 0) {
    return (
      <WindowFrame
        {...frame}
        caption={nextCaption}
        sentenceTitle
        feature={
          <SplitTiles
            candidates={q.splitCandidates}
            className="absolute inset-0"
          />
        }
        title={t('chooseCountryToQualify')}
      />
    );
  }

  // Over, with one flag for everyone: the list says it all, so it gets the
  // window's room.
  if (sharedFlag && q.isOver && q.qualified.length > 0) {
    return (
      <div className="dp-sim-caption is-first shrink-0 px-4 pb-3 pt-[11px] text-[17px] font-extrabold leading-tight tracking-[-0.01em] text-white [overflow-wrap:anywhere]">
        {t('view.stageOver', { stage: q.stage?.name ?? '' })}
      </div>
    );
  }

  if (q.latest && sharedFlag) {
    return (
      <WindowFrame
        {...frame}
        feature={
          <CrossfadeFlag
            country={q.latest}
            renderCard={(entry) => (
              <NameCard
                name={entry.name}
                song={sharedFlag.songOf(entry.code)?.song}
              />
            )}
          />
        }
      />
    );
  }

  if (q.latest) {
    return <WindowFrame {...frame} country={q.latest} title={q.latest.name} />;
  }

  // Before the first pick: the contest's or the edition's logo, or the heart, and how many places there are.
  return (
    <WindowFrame
      {...frame}
      sentenceTitle
      feature={
        <div className="absolute inset-0 grid place-items-center">
          <HostingLogo
            size={88}
            limits={LOGO_LIMITS.qualifiers}
            alt={contestName}
          />
        </div>
      }
      title={q.stage?.name ?? ''}
    />
  );
};

// ---------------------------------------------------------------------------
// One line: the latest qualifier (the sheet's peek, the stripe)

export const QualifierLine = ({
  q,
  trailing,
}: {
  q: QualifiersState;
  trailing?: React.ReactNode;
}) => {
  const caption = useQualifiedCaption(q);
  const { latest } = q;
  const sharedFlag = useSharedFlag();
  const song = latest && sharedFlag?.songOf(latest.code)?.song;

  return (
    <div className="flex items-center gap-3">
      {latest && sharedFlag ? null : latest ? (
        <img
          src={flagSrc(latest)}
          onError={(e) => handleFlagError(e.currentTarget, latest)}
          alt=""
          className="h-[31px] w-[46px] shrink-0 rounded-[5px] object-cover ring-1 ring-white/20"
        />
      ) : (
        <span className="grid h-[31px] w-[46px] shrink-0 place-items-center">
          <HostingLogo size={30} limits={LOGO_LIMITS.line} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-[16px] font-extrabold leading-tight tracking-[-0.01em] text-white ${
            latest ? 'uppercase' : ''
          }`}
        >
          {latest ? latest.name : q.stage?.name}
          {song && (
            <span className="ml-1.5 text-[14px] font-semibold normal-case text-white/80">
              {song}
            </span>
          )}
        </p>
        <p className="truncate text-[12.5px] font-semibold text-white/75">
          {caption}
        </p>
      </div>
      {trailing}
    </div>
  );
};

// ---------------------------------------------------------------------------
// The places: flags (peek, stripe) and the full list (column, open sheet)

/** Circles never get smaller than this: past it the places take a second row. */
const MIN_CHIP = 22;

/**
 * The places as flags in the order they were named, empty ones numbered:
 * where the standard mode shows the jury points strip. One row while every
 * circle can be at least MIN_CHIP wide, otherwise as many rows as needed
 * (a big contest's 20-odd places); a number scales with its circle
 * (`.dp-sim-chip-num`).
 */
export const PlaceChips = ({
  q,
  className = '',
  size = 28,
}: {
  q: QualifiersState;
  className?: string;
  size?: number;
}) => {
  const sharedFlag = useSharedFlag();

  return (
    <div
      aria-hidden="true"
      className={`grid ${className}`}
      style={{
        // As many MIN_CHIP tracks per row as fit (auto-fit counts with the
        // minimum, then drops the empty ones), sharing the row; each circle
        // stays at most `size` wide, centred in its track.
        gridTemplateColumns: `repeat(auto-fit, minmax(${MIN_CHIP}px, 1fr))`,
        gap: '4px 6px',
      }}
    >
      {Array.from({ length: q.total }, (_, index) => {
        const country = q.qualified[index];

        if (country && sharedFlag) {
          return (
            <span
              key={country.code}
              className="dp-sim-chip is-filled grid aspect-square w-full place-items-center justify-self-center rounded-full font-bold tabular-nums"
              style={{ maxWidth: size }}
            >
              <span className="dp-sim-chip-num">{index + 1}</span>
            </span>
          );
        }

        return country ? (
          <img
            key={country.code}
            src={flagSrc(country)}
            onError={(e) => handleFlagError(e.currentTarget, country)}
            alt=""
            className="dp-sim-chip aspect-square w-full justify-self-center rounded-full object-cover"
            style={{ maxWidth: size }}
          />
        ) : (
          <span
            key={`empty-${index}`}
            className="dp-sim-chip is-empty grid aspect-square w-full place-items-center justify-self-center rounded-full font-bold tabular-nums"
            style={{ maxWidth: size }}
          >
            <span className="dp-sim-chip-num">{index + 1}</span>
          </span>
        );
      })}
    </div>
  );
};

/** How the places are laid out: one column (roomy, then tight) or two. */
type ListFit = 'one' | 'tight' | 'two';
const FIT_ORDER: ListFit[] = ['one', 'tight', 'two'];
/** The column may come this close to the bottom of the screen. */
const FIT_BOTTOM_GAP = 8;

/**
 * The stage is over and every entry has the same flag: one column of places,
 * each with its song, as long as the whole column (its buttons too) stays on
 * the screen; else two columns of names. Where the list scrolls (a phone's sheet, a
 * phone on its side) it's always one. Each step is tried once per size of the window.
 */
const useListFit = (
  ref: React.RefObject<HTMLDivElement | null>,
  enabled: boolean,
  count: number,
): ListFit => {
  const [size, setSize] = useState('');
  const key = `${enabled}|${count}|${size}`;
  const [tried, setTried] = useState({ key, step: 0 });

  // A new size starts over (derived state, before anything is painted).
  if (tried.key !== key) setTried({ key, step: 0 });

  useEffect(() => {
    if (!enabled) return undefined;

    const read = () => setSize(`${window.innerWidth}x${window.innerHeight}`);

    read();
    window.addEventListener('resize', read);

    return () => window.removeEventListener('resize', read);
  }, [enabled]);

  useLayoutEffect(() => {
    const aside = ref.current?.closest('aside');

    if (!enabled || !aside || tried.key !== key) return;
    if (tried.step >= FIT_ORDER.length - 1) return;

    // A phone on its side: the column scrolls inside its height either way.
    if (getComputedStyle(aside).overflowY === 'auto') return;

    const scroller = getScrollParent(aside);
    const bottom =
      aside.getBoundingClientRect().bottom -
      (scroller?.getBoundingClientRect().top ?? 0) +
      (scroller?.scrollTop ?? 0);
    const fits =
      bottom <= (scroller?.clientHeight ?? window.innerHeight) - FIT_BOTTOM_GAP;

    if (!fits) setTried({ key, step: tried.step + 1 });
  }, [ref, enabled, key, tried]);

  return enabled ? FIT_ORDER[tried.step] : 'two';
};

/** One target stage's places (or all of them), numbered from `start`. */
const QualifiedPlaces = ({
  q,
  section,
  fit,
}: {
  q: QualifiersState;
  section: QualifierPlaces;
  fit: ListFit;
}) => {
  const t = useTranslations('simulation.view');
  const { roundedCountryContainer } = useThemeSpecifics();
  const headingId = useId();
  const columns = fit === 'two' ? 2 : 1;
  const rows = Math.ceil(section.places.length / columns);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2.5">
      <div className="flex items-baseline gap-3">
        <h3
          id={headingId}
          className="min-w-0 flex-1 text-[15px] font-extrabold leading-tight tracking-[-0.01em] text-white [overflow-wrap:anywhere]"
        >
          {section.heading}
        </h3>
        <span className="shrink-0 text-[12.5px] font-bold tabular-nums text-white/75">
          {t('countOfTotal', { count: section.filled, total: section.size })}
        </span>
      </div>
      <ol
        start={section.start + 1}
        className={`grid grid-flow-col gap-x-2.5 ${
          fit === 'tight' ? 'dp-sim-places-tight gap-y-0.5' : 'gap-y-1.5'
        }`}
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, auto)`,
        }}
      >
        {section.places.map((country, index) => {
          const place = section.start + index;
          // The next pick lands here: its outline in the accent.
          const next = !country && place === q.nextPlace ? 'is-next' : '';

          return (
            <li
              key={country?.code ?? `empty-${place}`}
              className="flex min-w-0 items-center gap-1.5"
            >
              <span
                className={`grid size-[22px] shrink-0 place-items-center rounded-full text-[11px] font-bold tabular-nums ${
                  country
                    ? 'bg-white/[0.12] text-white'
                    : `dp-sim-chip is-empty ${next}`
                }`}
              >
                {place + 1}
              </span>
              {country ? (
                <div className="min-w-0 flex-1">
                  <CountryQualificationItem
                    country={country}
                    compact
                    shouldAnimate
                    song={columns === 1 ? 'end' : 'none'}
                  />
                </div>
              ) : (
                <span
                  className={`dp-sim-slot h-[30px] min-w-0 flex-1 ${next} ${
                    roundedCountryContainer ? 'rounded-full' : 'rounded-[6px]'
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};

/**
 * "Qualified for the Grand Final": every place numbered, in two columns
 * filled top to bottom, in the order the qualifiers were named; empty places
 * as outlines of the theme's row, the next one in the accent. With several
 * target stages, one such list per target stage ("Qualified for the Grand
 * Final", then "…for the Wildcard round"), numbered on from the last.
 */
export const QualifiedList = ({ q }: { q: QualifiersState }) => {
  const ref = useRef<HTMLDivElement>(null);
  const sharedFlag = useSharedFlag();
  const fit = useListFit(ref, !!sharedFlag && q.isOver, q.qualified.length);

  return (
    <div ref={ref} className="flex flex-col gap-4">
      {q.sections.map((section) => (
        <QualifiedPlaces key={section.key} q={q} section={section} fit={fit} />
      ))}
    </div>
  );
};

// ---------------------------------------------------------------------------
// At random

/**
 * Next qualifier (one of the split's candidates while it shows), all left.
 * `onRunAll` runs after "All left" only: a single pick leaves the caller as
 * it is, like the peek's Random.
 */
export const QualifierRandomGroup = ({
  q,
  onRunAll,
}: {
  q: QualifiersState;
  onRunAll?: () => void;
}) => {
  const t = useTranslations('simulation.view');
  const random = useQualifierRandom();
  const groupId = useId();
  const splitCount = q.splitCandidates.length;

  return (
    <div
      role="group"
      aria-labelledby={groupId}
      className="flex flex-col gap-1.5"
    >
      <span id={groupId} className="text-[12.5px] font-bold text-white/75">
        {t('atRandom')}
      </span>
      <div
        className={`grid gap-1.5 ${
          q.remaining > 1 ? 'grid-cols-2' : 'grid-cols-1'
        }`}
      >
        <Button
          variant="surface"
          size="lg"
          className="min-w-0 justify-center !px-2"
          onClick={random.next}
          shortcut="random"
        >
          <span className="truncate">
            {splitCount > 0
              ? t('oneOfThese', { count: splitCount })
              : t('nextQualifier')}
          </span>
        </Button>
        {q.remaining > 1 && (
          <Button
            variant="surface"
            size="lg"
            className="min-w-0 justify-center !px-2"
            onClick={() => {
              random.all();
              onRunAll?.();
            }}
            shortcut="randomAll"
          >
            <span className="truncate">
              {t('allLeft', { count: q.remaining })}
            </span>
          </Button>
        )}
      </div>
    </div>
  );
};

/** The peek's one-tap Random: the next qualifier. */
export const QualifierRandomQuickButton = ({ q }: { q: QualifiersState }) => {
  const t = useTranslations('simulation');
  const random = useQualifierRandom();
  const splitCount = q.splitCandidates.length;

  return (
    <Button
      variant="surface"
      size="lg"
      className="shrink-0"
      Icon={<Dices className="size-[18px]" />}
      aria-label={`${t('view.atRandom')}: ${
        splitCount > 0
          ? t('view.oneOfThese', { count: splitCount })
          : t('view.nextQualifier')
      }`}
      onClick={random.next}
      shortcut="random"
    >
      {t('random')}
    </Button>
  );
};

/**
 * The stripe's random control, split like the standard mode's: the left part
 * names the next qualifier at random, the chevron offers every place left.
 */
export const QualifierRandomSplitButton = ({ q }: { q: QualifiersState }) => {
  const t = useTranslations('simulation');
  const random = useQualifierRandom();
  const randomKeys = useAriaKeyShortcuts('random');
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const half =
    'flex h-full items-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent hover:bg-white/[0.07]';
  const splitCount = q.splitCandidates.length;
  const nextLabel =
    splitCount > 0
      ? t('view.oneOfThese', { count: splitCount })
      : t('view.nextQualifier');

  return (
    <>
      <div
        ref={ref}
        className={`dp-act flex h-[40px] shrink-0 items-stretch overflow-hidden rounded-xl text-white ${
          open ? 'is-on' : ''
        }`}
      >
        <button
          type="button"
          onClick={random.next}
          aria-label={`${t('view.atRandom')}: ${nextLabel}`}
          aria-keyshortcuts={randomKeys}
          className={`${half} gap-2 pl-3 pr-2.5 text-[13px] font-extrabold`}
        >
          <Dices className="size-[18px] shrink-0" />
          {t('random')}
          <ShortcutHint id="random" placement="inline" />
        </button>
        <span className="my-2 w-px shrink-0 bg-white/15" aria-hidden="true" />
        <button
          type="button"
          aria-label={t('view.atRandom')}
          aria-expanded={open}
          aria-haspopup="true"
          onClick={() => setOpen((value) => !value)}
          className={`${half} w-9 justify-center`}
        >
          <ChevronDown
            className={`size-4 opacity-80 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>
      <Popover
        open={open}
        anchor={ref.current}
        onClose={() => setOpen(false)}
        ariaLabel={t('view.atRandom')}
        align="center"
        className="w-[240px] !p-1.5"
      >
        <div className="px-2.5 pb-1 pt-2 text-[12.5px] font-bold text-white/70">
          {t('view.atRandom')}
        </div>
        {[
          {
            label: nextLabel,
            run: random.next,
            shortcut: 'randomNext' as const,
          },
          ...(q.remaining > 1
            ? [
                {
                  label: t('view.allLeft', { count: q.remaining }),
                  run: random.all,
                  shortcut: 'randomAll' as const,
                },
              ]
            : []),
        ].map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={() => {
              setOpen(false);
              action.run();
            }}
            className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[14px] font-bold hover:bg-white/[0.08] focus-visible:bg-white/[0.08] focus-visible:outline-none"
          >
            <span className="min-w-0 truncate">{action.label}</span>
            <ShortcutHint
              id={action.shortcut}
              placement="inline"
              className="ml-auto"
            />
          </button>
        ))}
      </Popover>
    </>
  );
};

/** Until the first row is tapped (as in the standard mode). */
export const QualifierHint = ({ className = '' }: { className?: string }) => {
  const t = useTranslations('simulation');
  const hideVotingHints = useGeneralStore(
    (state) => state.settings.hideVotingHints,
  );
  const boardTapped = useSimViewStore((state) => state.boardTapped);

  if (hideVotingHints || boardTapped) return null;

  return (
    <p
      className={`text-[15px] font-semibold leading-snug text-white ${className}`}
    >
      {t('chooseCountryToQualify')}
    </p>
  );
};

// ---------------------------------------------------------------------------
// Results

/**
 * Stats for the stage that's over, with its modal and the S shortcut. One
 * per screen: the column's results, or the sheet's title row.
 */
export const QualifierStatsButton = ({
  iconOnly = false,
}: {
  iconOnly?: boolean;
}) => {
  const t = useTranslations('simulation');
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useShortcut('stats', () => setOpen(true));

  return (
    <>
      {iconOnly ? (
        <Button
          variant="surface"
          size="lg"
          title={t('phaseActions.viewStats')}
          aria-label={t('phaseActions.viewStats')}
          Icon={<ChartBar className="size-[18px]" />}
          onClick={() => setOpen(true)}
          shortcut="stats"
        />
      ) : (
        <Button
          variant="surface"
          size="lg"
          className="justify-center"
          Icon={<ChartBar className="size-[18px]" />}
          onClick={() => setOpen(true)}
          shortcut="stats"
        >
          {t('phaseActions.viewStats')}
        </Button>
      )}
      {(open || loaded) && (
        <FinalStatsModal
          isOpen={open}
          onClose={() => setOpen(false)}
          onLoaded={() => setLoaded(true)}
        />
      )}
    </>
  );
};

/** Stats and Share, then Continue: the stage is over. */
export const QualifierResultsActions = ({
  onShare,
  compact = false,
}: {
  onShare: () => void;
  /** The sheet: Stats and Share as icons next to the title instead. */
  compact?: boolean;
}) => {
  const t = useTranslations('simulation');
  const { canContinue, nextPhase, handleContinue } = usePhaseResults();

  useShortcut('continue', handleContinue, canContinue);

  return (
    <div className="flex flex-col gap-3">
      {!compact && (
        <div className="grid grid-cols-2 gap-2">
          <QualifierStatsButton />
          <Button
            variant="surface"
            size="lg"
            className="justify-center"
            Icon={<Share2 className="size-[18px]" />}
            onClick={onShare}
            shortcut="share"
          >
            {t('header.share')}
          </Button>
        </div>
      )}
      {canContinue && (
        <Button
          variant="cta"
          size="xl"
          snowCap="qualifiers-continue"
          className="w-full justify-center gap-2"
          onClick={handleContinue}
          shortcut="continue"
        >
          <span className="flex items-center gap-2">
            {t('phaseActions.continueTo', { nextPhase: nextPhase ?? '' })}
            <ArrowRight className="size-[18px]" />
          </span>
        </Button>
      )}
    </div>
  );
};
