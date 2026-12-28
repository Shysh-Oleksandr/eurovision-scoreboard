import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

import StatsFlag, { EntryFlag, useFlagSettings } from '../StatsFlag';

import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import { BaseCountry } from '@/models';
import { playHaptic } from '@/native/haptics';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { MAX_JURY_SIZE, MIN_JURY_SIZE } from '@/state/scoreboard/votingData';

type Country = Pick<BaseCountry, 'code' | 'name' | 'flag'>;

interface VoterPickerProps {
  /** The stage's entries that vote, A to Z. */
  entries: readonly Country[];
  /** Voters that aren't entries here, A to Z (the Rest of the World last). */
  votersOnly: readonly Country[];
  /** The stage's jurors, A to Z, last (docs/jurors.md). */
  jurors?: readonly Country[];
  selected: Country | undefined;
  onSelect: (code: string) => void;
  onPrevious: () => void;
  onNext: () => void;
}

/**
 * The Voting data's country: a combo like the stage's ("Country" caption
 * inside the control) with every voter in a menu, entries first, then
 * previous / next.
 */
export const VotingDataVoterPicker = ({
  entries,
  votersOnly,
  jurors = [],
  selected,
  onSelect,
  onPrevious,
  onNext,
}: VoterPickerProps) => {
  const t = useTranslations('simulation.finalStats.votingData');
  const flagSettings = useFlagSettings();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  // An entry that votes: its flag may be everyone's (docs/shared-flag.md).
  const sharedFlag = useSharedFlag();
  const item = (country: Country, isEntry = false): AnchoredMenuEntry => ({
    label: country.name,
    icon:
      isEntry && sharedFlag ? undefined : (
        <StatsFlag country={country} settings={flagSettings} size="sm" />
      ),
    onClick: () => onSelect(country.code),
    trailing:
      country.code === selected?.code ? (
        <Check className="size-4 text-accent" />
      ) : null,
  });

  const items: AnchoredMenuEntry[] = [
    ...(entries.length && (votersOnly.length || jurors.length)
      ? [{ variant: 'header' as const, label: t('entries') }]
      : []),
    ...entries.map((country) => item(country, true)),
    ...(votersOnly.length
      ? [
          { variant: 'header' as const, label: t('votingOnly') },
          ...votersOnly.map((country) => item(country)),
        ]
      : []),
    ...(jurors.length
      ? [
          { variant: 'header' as const, label: t('jurors') },
          ...jurors.map((country) => item(country)),
        ]
      : []),
  ];

  const SelectedFlag =
    selected && entries.includes(selected) ? EntryFlag : StatsFlag;

  const step = (move: () => void) => () => {
    playHaptic({ id: 'selection' });
    move();
  };

  return (
    <div className="dp-vd-voter">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="dp-combo flex items-center gap-3 h-[46px] 2cols:h-[44px] rounded-xl pl-3.5 pr-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span className="min-w-0 flex flex-col gap-[3px] leading-none">
          <span className="truncate text-[12px] font-semibold text-white/75">
            {t('country')}
          </span>
          <span className="flex min-w-0 items-center gap-2 text-[15px] font-extrabold tracking-[-0.01em]">
            {selected && (
              <SelectedFlag
                country={selected}
                settings={flagSettings}
                size="sm"
              />
            )}
            <span className="truncate">{selected?.name}</span>
          </span>
        </span>
        <ChevronDown className="ml-auto size-4 flex-none text-white/55" />
      </button>
      <button
        type="button"
        onClick={step(onPrevious)}
        aria-label={t('previous')}
        title={t('previous')}
        className="dp-icon-btn size-[46px] 2cols:size-11 rounded-xl grid place-items-center flex-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <ChevronLeft className="size-5" />
      </button>
      <button
        type="button"
        onClick={step(onNext)}
        aria-label={t('next')}
        title={t('next')}
        className="dp-icon-btn size-[46px] 2cols:size-11 rounded-xl grid place-items-center flex-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <ChevronRight className="size-5" />
      </button>
      <AnchoredMenu
        open={open}
        anchor={triggerRef.current}
        onClose={() => setOpen(false)}
        placement="bottom-start"
        ariaLabel={t('country')}
        plainHeaders
        minWidth={240}
        className="max-h-[min(440px,60vh)] overflow-y-auto narrow-scrollbar"
        items={items}
      />
    </div>
  );
};

interface JurySizeStepperProps {
  value: number;
  onChange: (value: number) => void;
}

/** How many jurors each jury has: the contest's setting, 1 to 10. */
export const JurySizeStepper = ({ value, onChange }: JurySizeStepperProps) => {
  const t = useTranslations('simulation.finalStats.votingData');
  const change = (next: number) => {
    playHaptic({ id: 'selection' });
    onChange(next);
  };

  return (
    <div
      role="group"
      aria-label={t('jurors')}
      className="dp-vd-jurors dp-vd-stepper dp-sim-seg 2cols:!h-11"
    >
      <span className="flex min-w-[58px] flex-col gap-[3px] pl-3 pr-1 leading-none">
        <span className="text-[12px] font-semibold text-white/75">
          {t('jurors')}
        </span>
        <span
          className="text-[15px] font-extrabold tabular-nums"
          aria-live="polite"
        >
          {value}
        </span>
      </span>
      <button
        type="button"
        onClick={() => change(value - 1)}
        disabled={value <= MIN_JURY_SIZE}
        aria-label={t('fewerJurors')}
        title={t('fewerJurors')}
        className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Minus className="size-[17px]" />
      </button>
      <button
        type="button"
        onClick={() => change(value + 1)}
        disabled={value >= MAX_JURY_SIZE}
        aria-label={t('moreJurors')}
        title={t('moreJurors')}
        className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Plus className="size-[17px]" />
      </button>
    </div>
  );
};
