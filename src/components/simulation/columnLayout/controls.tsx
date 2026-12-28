'use client';
import { ChevronDown, Cog, Dices, Pause, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useRef, useState } from 'react';

import { useShallow } from 'zustand/shallow';

import Popover from './Popover';
import { RandomAction, useQuickRandomAction } from './useRandomActions';
import { VoterInfo } from './useVoterInfo';

import { useBoardScreensStore } from '@/boardScreens/store';
import Button from '@/components/common/Button';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import {
  MAX_SPEED_SECONDS,
  MIN_SPEED_SECONDS,
} from '@/components/presentationPanel/usePresentationLoop';
import { canPlayByHand } from '@/flagParade/rules';
import { FLAG_PARADE_OPTIONS, FlagParade } from '@/flagParade/settings';
import { skipFlagParade } from '@/flagParade/store';
import { playHaptic } from '@/native/haptics';
import { RESULTS_SO_FAR_OPTIONS, ResultsSoFar } from '@/resultsSoFar/moments';
import { endResults } from '@/resultsSoFar/store';
import type { ShortcutId } from '@/shortcuts/actions';
import { ShortcutHint, useAriaKeyShortcuts } from '@/shortcuts/hints';
import { JuryPointsReveal, useGeneralStore } from '@/state/generalStore';
import { resolveStagePickQualifiers } from '@/state/scoreboard/stageOverrides';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { VOTE_INTRO_OPTIONS, VoteIntro } from '@/voteIntro/looks';

// ---------------------------------------------------------------------------
// Segmented control

interface SegmentedProps<T extends string> {
  value: T;
  /** `icon`: drawn before the label (decorative; the label names it). */
  options: { value: T; label: string; icon?: React.ReactNode }[];
  onChange: (value: T) => void;
  ariaLabel: string;
  /** Shown but not changeable (the reason goes in a hint beside it). */
  disabled?: boolean;
  /** Labels may take two lines (three long ones in a narrow panel). */
  wrap?: boolean;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  disabled = false,
  wrap = false,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={`dp-sim-seg flex gap-0.5 rounded-[11px] p-[3px] ${
        disabled ? 'opacity-55' : ''
      }`}
    >
      {options.map((option) => {
        const isOn = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isOn}
            disabled={disabled}
            onClick={() => {
              if (!isOn) playHaptic({ id: 'selection' });
              onChange(option.value);
            }}
            className={`${
              isOn ? 'is-on' : 'text-white/70 hover:text-white'
            } h-11 min-h-[44px] min-w-0 flex-1 rounded-lg ${
              wrap ? 'px-1 leading-[1.15]' : 'truncate px-2'
            } text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
          >
            {option.icon ? (
              <span className="flex items-center justify-center gap-1.5 min-w-0">
                <span aria-hidden="true" className="flex flex-none">
                  {option.icon}
                </span>
                <span className="truncate">{option.label}</span>
              </span>
            ) : (
              option.label
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Progress through the round

/**
 * The round's progress (`useRoundProgress`) as a 2px line along a floating
 * panel's top edge (the stripe, the sheet). It runs between the rounded
 * corners (`inset`: their radius), so even the first step shows. Nothing
 * while its setting is off.
 */
export const EdgeProgress = ({
  progress,
  inset,
}: {
  progress?: number;
  inset: number;
}) =>
  progress === undefined ? null : (
    <div
      aria-hidden="true"
      className="dp-sim-edge-progress pointer-events-none absolute top-0 h-[2px] rounded-full"
      style={{ left: inset, right: inset }}
    >
      <i
        className="rounded-full"
        style={{ width: `${Math.round(progress * 1000) / 10}%` }}
      />
    </div>
  );

// ---------------------------------------------------------------------------
// Presentation options

export const SpeedSlider = ({ className = '' }: { className?: string }) => {
  const t = useTranslations('simulation.presentation');
  const id = useId();
  const speed = useGeneralStore(
    (state) => state.presentationSettings.presentationSpeedSeconds,
  );
  const setPresentationSettings = useGeneralStore(
    (state) => state.setPresentationSettings,
  );

  return (
    <div className={className}>
      <div className="flex justify-between text-[12.5px] font-bold text-white/70">
        <label htmlFor={id}>{t('slow')}</label>
        <span aria-hidden="true">{t('fast')}</span>
      </div>
      <input
        id={id}
        type="range"
        min={MIN_SPEED_SECONDS}
        max={MAX_SPEED_SECONDS}
        step={0.5}
        value={speed}
        aria-valuetext={`${speed}`}
        onChange={(e) =>
          setPresentationSettings({
            presentationSpeedSeconds: Number(e.target.value),
          })
        }
        className="dp-sim-range mt-1.5 block h-5 w-full cursor-pointer"
      />
    </div>
  );
};

/** Grouping and the pause after douze points: only meaningful in jury rounds. */
const usePresentationGroupingFlags = () => {
  const { isPickQualifiersMode, enableJuryScaleReveal } = useGeneralStore(
    useShallow((state) => ({
      isPickQualifiersMode: state.settings.isPickQualifiersMode,
      enableJuryScaleReveal: state.settings.enableJuryScaleReveal,
    })),
  );
  const { isPickingQualifiers, isJuryVoting } = useScoreboardStore(
    useShallow((state) => {
      const stage = state.getCurrentStage();

      return {
        isPickingQualifiers: resolveStagePickQualifiers(stage, {
          isPickQualifiersMode,
        }),
        isJuryVoting: !!stage?.isJuryVoting,
      };
    }),
  );
  const withJuryOptions = isJuryVoting && !isPickingQualifiers;

  return {
    withJuryOptions,
    // The scale countdown reveals one value across the whole board at a
    // time, so grouping means nothing there; the douze pause still applies.
    withGrouping: withJuryOptions && !enableJuryScaleReveal,
  };
};

export const PresentationOptions = ({
  withSpeed = true,
}: {
  withSpeed?: boolean;
}) => {
  const t = useTranslations('simulation');
  const checkboxId = useId();
  const { withJuryOptions, withGrouping } = usePresentationGroupingFlags();
  // Also before a stage that's televote only, unlike the jury's options.
  const hasScreen = useBoardScreensStore((state) => state.hasScreen);
  const isFresh = useScoreboardStore((state) =>
    canPlayByHand(state.getCurrentStage(), state),
  );
  const withParade = withGrouping || (hasScreen && isFresh);
  const {
    juryPointsReveal,
    resultsSoFar,
    flagParade,
    voteIntro,
    pauseAfterAnimatedPoints,
  } = useGeneralStore(
    useShallow((state) => ({
      juryPointsReveal: state.settings.juryPointsReveal,
      resultsSoFar: state.settings.resultsSoFar,
      flagParade: state.settings.flagParade,
      voteIntro: state.settings.voteIntro,
      pauseAfterAnimatedPoints:
        state.presentationSettings.pauseAfterAnimatedPoints,
    })),
  );
  // Random's whole vote follows it too, so it's one of Settings' own.
  const setSettings = useGeneralStore((state) => state.setSettings);
  const setPresentationSettings = useGeneralStore(
    (state) => state.setPresentationSettings,
  );

  return (
    <div className="flex flex-col gap-3">
      {withGrouping && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[12.5px] font-bold text-white/75">
            {t('view.juryPoints')}
          </span>
          <Segmented<JuryPointsReveal>
            wrap
            ariaLabel={t('view.juryPoints')}
            value={juryPointsReveal}
            options={[
              {
                value: 'individual',
                label: t('presentation.pointsGrouping.individual'),
              },
              {
                value: 'grouped',
                label: t('presentation.pointsGrouping.grouped'),
              },
              {
                value: 'list',
                label: t('presentation.pointsGrouping.list'),
              },
            ]}
            onChange={(value) => setSettings({ juryPointsReveal: value })}
          />
        </div>
      )}
      {withGrouping && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[12.5px] font-bold text-white/75">
            {t('resultsSoFar.title')}
          </span>
          <CustomSelect
            options={RESULTS_SO_FAR_OPTIONS.map((value) => ({
              value,
              label: t(`resultsSoFar.options.${value}`),
            }))}
            value={resultsSoFar}
            onChange={(value) =>
              setSettings({ resultsSoFar: value as ResultsSoFar })
            }
            ariaLabel={t('resultsSoFar.title')}
            className="w-full"
            withIndicator={false}
          />
        </div>
      )}
      {withParade && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[12.5px] font-bold text-white/75">
            {t('flagParade.title')}
          </span>
          <CustomSelect
            options={FLAG_PARADE_OPTIONS.map((value) => ({
              value,
              label: t(`flagParade.options.${value}`),
            }))}
            value={flagParade}
            onChange={(value) =>
              setSettings({ flagParade: value as FlagParade })
            }
            ariaLabel={t('flagParade.title')}
            className="w-full"
            withIndicator={false}
          />
        </div>
      )}
      {withGrouping && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[12.5px] font-bold text-white/75">
            {t('voteIntro.title')}
          </span>
          <CustomSelect
            options={VOTE_INTRO_OPTIONS.map((value) => ({
              value,
              label: t(`voteIntro.options.${value}`),
            }))}
            value={voteIntro}
            onChange={(value) => setSettings({ voteIntro: value as VoteIntro })}
            ariaLabel={t('voteIntro.title')}
            className="w-full"
            withIndicator={false}
          />
        </div>
      )}
      {withJuryOptions && (
        <label
          htmlFor={checkboxId}
          className="flex cursor-pointer items-center gap-2.5 text-[13.5px] font-semibold text-white"
        >
          <input
            id={checkboxId}
            type="checkbox"
            className="dp-sim-check size-[18px] shrink-0 cursor-pointer"
            checked={pauseAfterAnimatedPoints}
            onChange={(e) =>
              setPresentationSettings({
                pauseAfterAnimatedPoints: e.target.checked,
              })
            }
          />
          {t('presentation.pauseAfterAnimatedPoints')}
        </label>
      )}
      {withSpeed && <SpeedSlider />}
    </div>
  );
};

/**
 * Present (the accent CTA) + the options gear next to it. While presenting,
 * the same spot holds Pause, and the gear only the jury options (the speed
 * is out in the open then).
 */
export const PresentRow = ({
  size = 'lg',
  isPresenting = false,
  withJuryOptions = true,
}: {
  size?: 'md' | 'lg';
  isPresenting?: boolean;
  /** Presenting: the gear has nothing to offer in a televote round. */
  withJuryOptions?: boolean;
}) => {
  const t = useTranslations('simulation');
  const setPresentationSettings = useGeneralStore(
    (state) => state.setPresentationSettings,
  );
  const gearRef = useRef<HTMLDivElement>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const showGear = !isPresenting || withJuryOptions;

  return (
    <div className="flex gap-2">
      <Button
        variant="cta"
        size={size}
        snowCap="present"
        className="flex-1 justify-center"
        Icon={
          isPresenting ? (
            <Pause className="size-[18px]" fill="currentColor" />
          ) : (
            <Play className="size-[18px]" fill="currentColor" />
          )
        }
        onClick={() => setPresentationSettings({ isPresenting: !isPresenting })}
        shortcut="present"
      >
        {isPresenting ? t('presentation.pause') : t('view.present')}
      </Button>
      {showGear && (
        <div ref={gearRef} className="contents">
          <Button
            variant="surface"
            size={size}
            title={t('view.presentationOptions')}
            aria-label={t('view.presentationOptions')}
            aria-pressed={optionsOpen}
            className={optionsOpen ? 'is-on' : ''}
            Icon={<Cog className="size-[18px]" />}
            onClick={() => setOptionsOpen((open) => !open)}
          />
        </div>
      )}
      <Popover
        open={optionsOpen && showGear}
        anchor={(gearRef.current?.firstElementChild as HTMLElement) ?? null}
        onClose={() => setOptionsOpen(false)}
        ariaLabel={t('view.presentationOptions')}
        className="w-[340px]"
      >
        <div className="mb-3 text-[14px] font-extrabold">
          {t('view.presentation')}
        </div>
        <PresentationOptions withSpeed={!isPresenting} />
      </Popover>
    </div>
  );
};

// ---------------------------------------------------------------------------
// The stop after the last jury (docs/results-so-far.md)

/**
 * On to the televote. By hand it's the one filled button, in Present's
 * place; in a presentation it goes on by itself, so it's a quiet way to skip.
 */
export const ContinueToTelevoteButton = ({
  size = 'lg',
  quiet = false,
  className = '',
}: {
  size?: 'md' | 'lg';
  quiet?: boolean;
  className?: string;
}) => {
  const t = useTranslations('simulation.juryScaleReveal');

  return (
    <Button
      variant={quiet ? 'surface' : 'cta'}
      size={size}
      className={`justify-center ${className}`}
      onClick={endResults}
      shortcut="continue"
    >
      {t('continueToTelevote')}
    </Button>
  );
};

// ---------------------------------------------------------------------------
// The flag parade (docs/flag-parade.md)

/** In the points strip's place while everyone comes by. */
export const SkipParadeButton = ({
  size = 'lg',
  className = '',
}: {
  size?: 'md' | 'lg';
  className?: string;
}) => {
  const t = useTranslations('simulation.flagParade');

  return (
    <Button
      variant="surface"
      size={size}
      className={`w-full justify-center ${className}`}
      onClick={skipFlagParade}
      shortcut="continue"
    >
      {t('skip')}
    </Button>
  );
};

// ---------------------------------------------------------------------------
// At random

const RandomButtonLabel = ({ action }: { action: RandomAction }) => (
  <span className="flex min-w-0 flex-col items-center gap-[3px] leading-none">
    <span className="max-w-full truncate">{action.label}</span>
    {action.detail && (
      <span className="max-w-full truncate text-[12.5px] font-semibold text-white/75">
        {action.detail}
      </span>
    )}
  </span>
);

/** Each scope's own key (N, V, F by default). */
const RANDOM_SCOPE_SHORTCUTS: Record<RandomAction['id'], ShortcutId> = {
  next: 'randomNext',
  voter: 'randomVoter',
  all: 'randomAll',
};

/** "At random" with one button per scope: next value / this voter / everyone. */
export const AtRandomGroup = ({
  voter,
  onRun,
}: {
  voter: VoterInfo;
  /** After any of them (the phone sheet closes to show the board). */
  onRun?: () => void;
}) => {
  const { actions, quick } = useQuickRandomAction(voter);

  return (
    <RandomActionsGroup actions={actions} quickId={quick.id} onRun={onRun} />
  );
};

export const RandomActionsGroup = ({
  actions,
  quickId,
  onRun,
}: {
  actions: RandomAction[];
  /** The scope Space runs. */
  quickId: RandomAction['id'];
  onRun?: () => void;
}) => {
  const t = useTranslations('simulation.view');
  const groupId = useId();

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
        className="grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${actions.length}, minmax(0, 1fr))`,
        }}
      >
        {actions.map((action) => (
          <Button
            key={action.id}
            variant="surface"
            size="lg"
            className="min-w-0 justify-center !px-2"
            onClick={() => {
              action.run();
              onRun?.();
            }}
            aria-label={
              action.detail ? `${action.label}, ${action.detail}` : undefined
            }
            // Space runs the scope the one-tap Random repeats; its hint
            // moves there after a whole vote.
            shortcut={
              action.id === quickId
                ? 'random'
                : RANDOM_SCOPE_SHORTCUTS[action.id]
            }
          >
            <RandomButtonLabel action={action} />
          </Button>
        ))}
      </div>
    </div>
  );
};

/**
 * The stripe's random control, split in two: the left part gives the quick
 * scope at once (the next value, or the whole vote once that was picked; the
 * televote: this country), the chevron opens every scope and runs the one
 * picked. Picking a jury scope makes it the quick one.
 */
export const RandomSplitButton = ({
  voter,
  stretch = false,
}: {
  voter: VoterInfo;
  /** As wide as its container (the compact column), not as its label. */
  stretch?: boolean;
}) => (
  <RandomActionsSplitButton
    {...useQuickRandomAction(voter)}
    stretch={stretch}
  />
);

export const RandomActionsSplitButton = ({
  actions,
  quick,
  isWholeVote = false,
  stretch = false,
}: {
  actions: RandomAction[];
  quick: RandomAction;
  /** Says "whole vote" under Random. */
  isWholeVote?: boolean;
  stretch?: boolean;
}) => {
  const t = useTranslations('simulation');
  const randomKeys = useAriaKeyShortcuts('random');
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const half =
    'flex h-full items-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent hover:bg-white/[0.07]';

  return (
    <>
      <div
        ref={ref}
        className={`dp-act flex shrink-0 items-stretch overflow-hidden rounded-xl text-white ${
          stretch ? 'h-[46px] w-full' : 'h-[40px]'
        } ${open ? 'is-on' : ''}`}
      >
        <button
          type="button"
          onClick={quick.run}
          aria-label={`${t('view.atRandom')}: ${
            quick.detail ? `${quick.label}, ${quick.detail}` : quick.label
          }`}
          aria-keyshortcuts={randomKeys}
          className={`${half} gap-2 pl-3 pr-2.5 text-[13px] font-extrabold ${
            stretch ? 'min-w-0 flex-1 justify-center' : ''
          }`}
        >
          <Dices className="size-[18px] shrink-0" />
          <span className="flex flex-col items-start gap-[3px] leading-none">
            {t('random')}
            {isWholeVote && (
              <span className="text-[11px] font-semibold text-white/70">
                {t('view.wholeVote')}
              </span>
            )}
          </span>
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
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            onClick={() => {
              setOpen(false);
              action.run();
            }}
            className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[14px] font-bold hover:bg-white/[0.08] focus-visible:bg-white/[0.08] focus-visible:outline-none"
          >
            <span className="min-w-0 truncate">{action.label}</span>
            {action.detail && (
              <span className="shrink-0 text-[12.5px] font-semibold text-white/60">
                {action.detail}
              </span>
            )}
            <ShortcutHint
              id={RANDOM_SCOPE_SHORTCUTS[action.id]}
              placement="inline"
              className="ml-auto"
            />
          </button>
        ))}
      </Popover>
    </>
  );
};

/**
 * "All at once" (docs/jurors.md): the jury's one control. Every remaining
 * jury ballot lands together, then the televote begins (or, on a Jury only
 * stage, the results).
 */
export const JuryTogetherButton = ({
  className = '',
  size = 'lg',
}: {
  className?: string;
  size?: 'md' | 'lg';
}) => {
  const t = useTranslations('simulation.juryTogether');
  const finishJuryVotingRandomly = useScoreboardStore(
    (state) => state.finishJuryVotingRandomly,
  );

  return (
    <Button
      variant="cta"
      size={size}
      className={`justify-center ${className}`}
      onClick={() => finishJuryVotingRandomly({ together: true })}
      shortcut="random"
    >
      {t('show')}
    </Button>
  );
};
