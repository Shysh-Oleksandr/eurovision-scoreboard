'use client';
import { Dices } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useShallow } from 'zustand/shallow';

import { RandomActionsGroup, RandomActionsSplitButton } from '../controls';
import CrossfadeFlag from '../CrossfadeFlag';
import { useSimViewStore } from '../simViewStore';
import type { RandomAction } from '../useRandomActions';
import { useOrdinalCaption, WindowFrame } from '../VoterWindow';
import { ThemePointsStrip } from '../VotingColumn';

import { useScaleReveal } from './ScaleRevealContext';

import Button from '@/components/common/Button';
import { VoterMark } from '@/components/jurors/JurorMark';
import { BoardCap, BoardFlag } from '@/components/setup/hub/lineup/CountryTile';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

// ---------------------------------------------------------------------------
// Who gives, and what

/** The round's progress, or undefined while its setting is off. */
export const useScaleProgress = () => {
  const { progress } = useScaleReveal();
  const showProgress = useGeneralStore(
    (state) => state.settings.shouldShowJuryVotingProgress,
  );

  return showProgress ? progress : undefined;
};

/**
 * The value every jury gives, as big as its box takes, in the colours the
 * same points have on the board. A new value comes up from below.
 */
const ScaleNumeral = ({ points }: { points: number }) => (
  <span
    aria-hidden="true"
    className="dp-scale-numeral dp-scoreboard-font bg-countryItem-juryLastPointsBg text-countryItem-juryLastPointsText"
    style={{ '--digits': String(points).length } as React.CSSProperties}
  >
    <b key={points}>{points}</b>
  </span>
);

/** The window's two lines: "Croatia, 2nd of 17 countries" or "17 juries, 3 points". */
const useShownText = () => {
  const t = useTranslations('simulation');
  const { shown, votersCount, voterKind, isCombined } = useScaleReveal();
  const ordinal = useOrdinalCaption({
    index: shown?.kind === 'voter' ? shown.position : 1,
    total: votersCount,
    voterKind,
  });

  if (shown?.kind === 'voter') {
    return { title: shown.voter.name, caption: ordinal };
  }

  return {
    title: t('juryTogether.count', {
      kind: isCombined ? 'voters' : voterKind,
      count: votersCount,
    }),
    caption: shown ? t('view.pointsCount', { count: shown.points }) : undefined,
  };
};

/**
 * The spokesperson's window. The countdown has no spokesperson, so the value
 * itself takes the screen, 1 to 10; then each jury's flag with its 12.
 */
export const ScaleWindow = ({
  className,
  windowClassName,
}: {
  className?: string;
  windowClassName?: string;
}) => {
  const { shown } = useScaleReveal();
  const { title, caption } = useShownText();

  return (
    <WindowFrame
      className={className}
      windowClassName={windowClassName}
      country={shown?.kind === 'voter' ? shown.voter : undefined}
      feature={
        shown?.kind === 'value' ? (
          <ScaleNumeral points={shown.points} />
        ) : undefined
      }
      title={title}
      caption={caption}
      progress={useScaleProgress()}
    />
  );
};

/** The same in one line: the sheet's peek, the stripe, the narrow column. */
export const ScaleLine = ({ trailing }: { trailing?: React.ReactNode }) => {
  const { shown } = useScaleReveal();
  const { title, caption } = useShownText();

  return (
    <div className="flex items-center gap-3">
      <span className="relative h-[31px] w-[46px] shrink-0 overflow-hidden rounded-[5px] ring-1 ring-white/20">
        {shown?.kind === 'value' ? (
          <ScaleNumeral points={shown.points} />
        ) : (
          <CrossfadeFlag country={shown?.voter} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] font-extrabold uppercase leading-tight tracking-[-0.01em] text-white">
          {title}
        </p>
        <p className="truncate text-[12.5px] font-semibold text-white/75">
          {caption}
        </p>
      </div>
      {trailing}
    </div>
  );
};

/** The theme's points strip with the value that comes next. */
export const ScalePointsStrip = () => {
  const { nextPointsIndex } = useScaleReveal();

  return <ThemePointsStrip activeIndex={nextPointsIndex} />;
};

// ---------------------------------------------------------------------------
// By hand

/**
 * What a tap on a bar gives, and whose points they are while the window shows
 * the value rather than that jury. A tap that can't count says why here.
 */
export const ScaleHint = ({ compact = false }: { compact?: boolean }) => {
  const t = useTranslations('simulation');
  const { giver, shown, refusal, votersCount, voterKind } = useScaleReveal();
  const { hideVotingHints, minimalisticFlags } = useGeneralStore(
    useShallow((state) => ({
      hideVotingHints: state.settings.hideVotingHints,
      minimalisticFlags: state.settings.enableMinimalisticFlags,
    })),
  );
  const boardTapped = useSimViewStore((state) => state.boardTapped);
  const ordinal = useOrdinalCaption({
    index: giver?.position ?? 1,
    total: votersCount,
    voterKind,
  });
  const isShown =
    shown?.kind === 'voter' && shown.voter.code === giver?.voter.code;
  const hasHint = !!giver && !hideVotingHints && !(isShown && boardTapped);

  if (!refusal && !hasHint) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <p
        aria-live="polite"
        className={`font-semibold leading-snug text-white ${
          compact ? 'text-[13px]' : 'text-[15px]'
        }`}
      >
        {refusal ??
          t('chooseCountryToGivePoints', { count: giver?.points ?? 0 })}
      </p>
      {hasHint && !isShown && giver && (
        <p className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-white/75">
          <VoterMark voter={giver.voter} size={20}>
            <img
              src={getFlagPath(giver.voter, 'round', minimalisticFlags)}
              onError={(e) =>
                handleFlagError(e.currentTarget, giver.voter, 'round')
              }
              alt=""
              className="size-5 shrink-0 rounded-full object-cover"
            />
          </VoterMark>
          <span className="truncate text-white">{giver.voter.name}</span>
          <span className="shrink-0">{ordinal}</span>
        </p>
      )}
    </div>
  );
};

/** Phones: the hint alone, until a bar was first tapped on this device. */
export const ScaleShortHint = () => {
  const t = useTranslations('simulation');
  const { giver } = useScaleReveal();
  const hideVotingHints = useGeneralStore(
    (state) => state.settings.hideVotingHints,
  );
  const boardTapped = useSimViewStore((state) => state.boardTapped);

  if (!giver || hideVotingHints || boardTapped) return null;

  return (
    <p className="-mb-1 text-[13px] font-semibold leading-snug text-white/80">
      {t('chooseCountryToGivePoints', { count: giver.points })}
    </p>
  );
};

/**
 * Sheet and stripe: why a tap gave nothing, floating over them, so the bars
 * (fitted to what's under them) don't move for it.
 */
export const ScaleRefusal = () => {
  const { refusal } = useScaleReveal();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-x-2.5 bottom-full mb-2.5 flex justify-center"
    >
      {refusal && (
        <p className="dp-sim-float dp-sim-float-in rounded-[14px] px-3.5 py-2.5 text-center text-[13.5px] font-semibold leading-snug text-white">
          {refusal}
        </p>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// At random

/**
 * The countdown's two scopes: what comes next (a value from every jury, or
 * the next spokesperson's 12) and everything left.
 */
const useScaleRandom = (): RandomAction[] => {
  const t = useTranslations('simulation.view');
  const { next, giver, isCombined } = useScaleReveal();
  const { advance, finishRandomly } = useScoreboardStore(
    useShallow((state) => ({
      advance: state.advanceJuryScaleReveal,
      finishRandomly: state.finishJuryScaleRevealRandomly,
    })),
  );

  return useMemo(() => {
    const points = t('pointsCount', {
      count: next?.kind === 'value' ? next.points : giver?.points ?? 0,
    });

    return [
      next?.kind === 'voter'
        ? { id: 'next', label: next.voter.name, detail: points, run: advance }
        : { id: 'next', label: points, run: advance },
      {
        id: 'all',
        label: isCombined ? t('allVoters') : t('allJuries'),
        detail: t('wholeVote'),
        run: finishRandomly,
      },
    ];
  }, [t, next, giver?.points, isCombined, advance, finishRandomly]);
};

export const ScaleRandomGroup = ({ onRun }: { onRun?: () => void }) => (
  <RandomActionsGroup actions={useScaleRandom()} quickId="next" onRun={onRun} />
);

export const ScaleRandomSplitButton = ({ stretch }: { stretch?: boolean }) => {
  const actions = useScaleRandom();

  return (
    <RandomActionsSplitButton
      actions={actions}
      quick={actions[0]}
      stretch={stretch}
    />
  );
};

/** The peek's one-tap Random. */
export const ScaleRandomQuickButton = () => {
  const t = useTranslations('simulation');
  const [quick] = useScaleRandom();

  return (
    <Button
      variant="surface"
      size="lg"
      className="shrink-0"
      Icon={<Dices className="size-[18px]" />}
      aria-label={`${t('view.atRandom')}: ${
        quick.detail ? `${quick.label}, ${quick.detail}` : quick.label
      }`}
      onClick={quick.run}
      shortcut="random"
    >
      {t('random')}
    </Button>
  );
};

// ---------------------------------------------------------------------------
// The beat after the last 12

/** "Jury vote complete": the bars hold until the show goes on. */
export const ScaleFinishNote = () => {
  const t = useTranslations('simulation.juryScaleReveal');

  return (
    <p className="text-[15px] font-semibold leading-snug text-white">
      {t('juryVoteComplete')}
    </p>
  );
};

/** On to the televote, or to the results: the one filled button then. */
export const ScaleFinishButton = ({
  size = 'lg',
  className = '',
}: {
  size?: 'md' | 'lg';
  className?: string;
}) => {
  const t = useTranslations('simulation.juryScaleReveal');
  const { hasTelevoteNext } = useScaleReveal();
  const advance = useScoreboardStore((state) => state.advanceJuryScaleReveal);

  return (
    <Button
      variant="cta"
      size={size}
      className={`justify-center ${className}`}
      onClick={advance}
      shortcut="continue"
    >
      {hasTelevoteNext ? t('continueToTelevote') : t('showResults')}
    </Button>
  );
};

// ---------------------------------------------------------------------------
// In the lead

/** A row with the gap under it: this much, or a little less to fit five. */
const LEAD_PITCH = 37;
const LEAD_MIN_PITCH = 32;
const LEAD_GAP = 4;
/** The heading over the rows. */
const LEAD_HEADING = 24;
const LEAD_MAX = 5;
/** Fewer than this isn't worth a list. */
const LEAD_MIN = 3;

/**
 * The top of the table, in the column's spare height: the bars keep their
 * running order, so nothing else says who's ahead of whom. The theme's board
 * rows, as many as fit (three to five, else none); they trade places as the
 * points come in.
 */
export const ScaleLeaders = ({ className = '' }: { className?: string }) => {
  const t = useTranslations('simulation.juryScaleReveal');
  const { ranking, columns } = useScaleReveal();
  const look = useBoardRowLook();
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;

    if (!el) return undefined;

    const read = () => setRoom(el.clientHeight);

    read();

    const observer = new ResizeObserver(read);

    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  const listRoom = room - LEAD_HEADING + LEAD_GAP;
  const fits = Math.min(LEAD_MAX, Math.floor(listRoom / LEAD_MIN_PITCH));
  const pitch = Math.min(LEAD_PITCH, Math.floor(listRoom / Math.max(fits, 1)));
  // Rows keep one order in the page and only their places move: a row React
  // moves in the DOM would fade in again instead of gliding.
  const rows = useMemo(() => {
    if (fits < LEAD_MIN) return [];

    const places = new Map(
      ranking.slice(0, fits).map((code, index) => [code, index]),
    );

    return columns
      .filter(({ country }) => places.has(country.code) && country.points > 0)
      .map(({ country }) => ({
        country,
        index: places.get(country.code) ?? 0,
      }));
  }, [fits, ranking, columns]);
  const radius = look.rounded ? 'rounded-full' : 'rounded-[3px]';

  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      {rows.length > 0 && (
        <>
          <h3 className="h-6 text-[12.5px] font-bold leading-none text-white/75">
            {t('inTheLead')}
          </h3>
          <ul
            className="dp-scoreboard-font relative"
            style={{ height: rows.length * pitch }}
          >
            {rows.map(({ country, index }) => (
              <li
                key={country.code}
                className="dp-scale-lead absolute inset-x-0 top-0 flex gap-[6px]"
                style={{
                  height: pitch - LEAD_GAP,
                  transform: `translateY(${index * pitch}px)`,
                }}
              >
                <span
                  className={`grid w-8 flex-none place-items-center text-[13px] font-bold tabular-nums bg-countryItem-juryPlaceContainerBg text-countryItem-juryPlaceText ${radius}`}
                  style={look.placeStyle}
                >
                  {index + 1}
                </span>
                <span
                  className={`flex min-w-0 flex-1 items-center gap-2 overflow-hidden bg-countryItem-juryBg text-countryItem-juryCountryText ${radius}`}
                  style={look.rowStyle}
                >
                  <BoardFlag country={country} look={look} eager />
                  <span
                    className={`min-w-0 flex-1 truncate font-bold ${
                      look.uppercase ? 'uppercase text-[13px]' : 'text-[14px]'
                    } ${look.flagShape === 'none' ? 'pl-3' : ''}`}
                  >
                    {country.name}
                  </span>
                  <BoardCap look={look} widthClassName="w-[46px]">
                    <span className="text-[14px] font-bold tabular-nums">
                      {country.points}
                    </span>
                  </BoardCap>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};
