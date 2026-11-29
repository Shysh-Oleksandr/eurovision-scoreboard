'use client';

import { Check, ChevronLeft, ChevronRight, CopyPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useRef, useState } from 'react';

import Image from 'next/image';

import {
  ContestLoadMode,
  ContestOpenChoice,
  hasSavedVotes,
  openLoadOptions,
} from './contestLoadOptions';
import { useSaveOpenContest } from './hooks/useSaveOpenContest';

import { useThemeByIdQuery } from '@/api/themes';
import { TrophyIcon } from '@/assets/icons/TrophyIcon';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal/Modal';
import ModalBottomContent from '@/components/common/Modal/ModalBottomContent';
import { useContestDirtyState } from '@/components/setup/hooks/useContestDirtyState';
import { CONTEST_TYPE_NAMES, parseContestKey } from '@/data/contestTypes';
import {
  LoadContestOptions,
  SimulationLoadOptions,
} from '@/helpers/contestSnapshot';
import { getFlagPath } from '@/helpers/getFlagPath';
import { playHaptic } from '@/native/haptics';
import { useCountriesStore } from '@/state/countriesStore';
import { ContestLoadRequest, useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import { contestHostCountry, getHostingCountryLogo } from '@/theme/hosting';

interface LoadContestModalProps {
  request: ContestLoadRequest;
  initialMode: ContestLoadMode;
  onClose: () => void;
  /** Resolves to whether the load worked; the flow closes the dialog when it did. */
  onLoad: (
    options: LoadContestOptions,
    mode: ContestLoadMode,
  ) => Promise<boolean>;
}

type Part = 'generalInfo' | 'theme' | 'setup' | 'simulation';

/** "Eurovision 2024", "Junior Eurovision 2025" for a built-in theme key. */
const builtInThemeName = (key: string) => {
  const { year, contestType } = parseContestKey(key);

  return `${CONTEST_TYPE_NAMES[contestType]} ${year}`;
};

/** A radio or checkbox drawn as a whole row: the title, then a one-line hint. */
const ChoiceRow = ({
  type,
  name,
  checked,
  disabled,
  onChange,
  title,
  hint,
  inputRef,
  className = '',
}: {
  type: 'radio' | 'checkbox';
  name?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  title: string;
  hint?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  className?: string;
}) => (
  <label
    className={`dp-load-row flex items-center gap-3 min-h-[56px] px-3.5 py-2.5 rounded-xl ${
      checked ? 'is-on' : ''
    } ${disabled ? 'is-disabled' : 'cursor-pointer'} ${className}`}
  >
    <input
      ref={inputRef}
      type={type}
      name={name}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="sr-only"
    />
    {type === 'radio' ? (
      <span
        aria-hidden="true"
        className="dp-load-radio size-[18px] flex-none rounded-full"
      />
    ) : (
      <span
        aria-hidden="true"
        className={`dp-check grid size-[18px] flex-none place-items-center rounded-[5px] ${
          checked ? 'is-on' : ''
        }`}
      >
        <Check className="size-3" strokeWidth={3} />
      </span>
    )}
    <span className="min-w-0 flex-1">
      <span className="block text-[14px] font-extrabold leading-[1.3]">
        {title}
      </span>
      {hint && (
        <span className="mt-0.5 block text-[12.5px] font-semibold leading-[1.4] text-white/75 text-pretty">
          {hint}
        </span>
      )}
    </span>
  </label>
);

const LoadContestModal: React.FC<LoadContestModalProps> = ({
  request,
  initialMode,
  onClose,
  onLoad,
}) => {
  const t = useTranslations();
  const tLoad = useTranslations('widgets.contests.loadDialog');
  const ids = useId();
  const { contest } = request;

  const [mode, setMode] = useState<ContestLoadMode>(initialMode);
  const [choice, setChoice] = useState<ContestOpenChoice>('results');
  const [parts, setParts] = useState<Record<Part, boolean>>({
    generalInfo: false,
    theme: false,
    setup: false,
    simulation: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const user = useAuthStore((state) => state.user);
  const activeContest = useGeneralStore((state) => state.activeContest);
  const openContestName = useGeneralStore(
    (state) => state.settings.contestName,
  );
  const customTheme = useGeneralStore((state) => state.customTheme);
  const themeYear = useGeneralStore((state) => state.themeYear);
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );
  const customCountries = useCountriesStore((state) => state.customCountries);

  const hasUnsavedChanges = useContestDirtyState();
  const { save: saveOpenContest, isSaving } = useSaveOpenContest();
  const ownsOpenContest =
    !!activeContest && !!user && activeContest.userId.toString() === user._id;

  const hasVotes = hasSavedVotes(request);

  // The theme row: only for a theme that isn't the one in use already.
  const { data: savedTheme } = useThemeByIdQuery(
    contest.themeId ?? '',
    mode === 'copy' && !!contest.themeId,
  );
  const isThemeInUse = contest.themeId
    ? customTheme?._id === contest.themeId
    : !customTheme && themeYear === contest.standardThemeId;
  const showThemeRow =
    !!(contest.themeId || contest.standardThemeId) && !isThemeInUse;
  const themeName = contest.themeId
    ? savedTheme?.name ?? t('common.custom')
    : contest.standardThemeId
    ? builtInThemeName(contest.standardThemeId)
    : '';

  // Votes need the line-up they were cast for.
  const copyOptions: LoadContestOptions = {
    generalInfo: parts.generalInfo,
    theme: showThemeRow && parts.theme,
    setup: parts.setup,
    simulation: hasVotes && parts.setup && parts.simulation,
    simulationLoadOption: SimulationLoadOptions.RESULTS,
  };
  const hasCopyPick =
    copyOptions.generalInfo || !!copyOptions.theme || copyOptions.setup;

  const { logo, isExisting } = getHostingCountryLogo(
    contestHostCountry(contest, customCountries),
    true,
    shouldUse2026WhiteHeartFlags,
  );

  const stageCount = contest.stageNames?.length ?? 0;
  const facts = [
    stageCount === 1
      ? contest.stageNames[0]
      : stageCount > 1
      ? tLoad('nStages', { count: stageCount })
      : null,
    contest.totalParticipants > 0
      ? t('widgets.contests.nParticipants', {
          count: contest.totalParticipants,
        })
      : null,
  ].filter(Boolean);

  // Switching between opening and copying puts focus on the new view's
  // first choice, where the old view's switch was.
  const firstChoiceRef = useRef<HTMLInputElement>(null);
  const switchedRef = useRef(false);

  useEffect(() => {
    if (!switchedRef.current) return;
    firstChoiceRef.current?.focus();
  }, [mode]);

  const switchMode = (next: ContestLoadMode) => {
    switchedRef.current = true;
    setFailed(false);
    setMode(next);
  };

  const togglePart = (part: Part) => {
    setParts((prev) => {
      playHaptic({ id: 'toggle', on: !prev[part] });

      return { ...prev, [part]: !prev[part] };
    });
  };

  const canLoad = mode === 'open' || hasCopyPick;

  const handleLoad = async () => {
    if (!canLoad || isLoading) return;
    setIsLoading(true);
    setFailed(false);

    const ok = await onLoad(
      mode === 'open' ? openLoadOptions(request, choice) : copyOptions,
      mode,
    );

    if (!ok) {
      setIsLoading(false);
      setFailed(true);
    }
  };

  // Enter on a choice loads, as in a form.
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      e.key === 'Enter' &&
      !e.nativeEvent.isComposing &&
      e.target instanceof HTMLInputElement
    ) {
      e.preventDefault();
      void handleLoad();
    }
  };

  const titleId = `${ids}-title`;
  const summaryId = `${ids}-summary`;

  const choices: { value: ContestOpenChoice; title: string; hint: string }[] = [
    {
      value: 'results',
      title: tLoad('results'),
      hint: tLoad('resultsHint'),
    },
    { value: 'replay', title: tLoad('replay'), hint: tLoad('replayHint') },
    { value: 'fresh', title: tLoad('fresh'), hint: tLoad('freshHint') },
  ];

  // Shown until the load starts: the load itself changes the setup.
  const showUnsaved = mode === 'open' && hasUnsavedChanges && !isLoading;

  const switchClassName =
    'flex items-start gap-2 min-h-[44px] -mx-1 px-1 py-2.5 rounded-lg text-left text-[13.5px] leading-[1.4] font-extrabold text-white/85 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

  return (
    <Modal
      isOpen
      onClose={onClose}
      ariaLabelledBy={titleId}
      ariaDescribedBy={facts.length > 0 ? summaryId : undefined}
      containerClassName="dp-dialog !w-[min(calc(100%-1.5rem),480px)] !mx-0 !rounded-2xl"
      contentClassName="dp-flat !px-4 !pt-[18px] !pb-3 2cols:!px-[22px] 2cols:!pt-[22px] 2cols:!pb-4"
      overlayClassName="!z-[1110]"
      unstyledSurface
      withBlur
      bottomContent={
        <ModalBottomContent
          onClose={onClose}
          onSave={() => void handleLoad()}
          isSaving={isLoading}
          saveButtonDisabled={!canLoad}
          saveButtonText={
            mode === 'open' ? t('common.load') : tLoad('copyAction')
          }
          saveButtonIcon={
            mode === 'open' ? (
              <TrophyIcon className="size-5" />
            ) : (
              <CopyPlus className="size-5" />
            )
          }
          className="border-t border-[var(--hair)]"
        />
      }
    >
      <div className="text-white" onKeyDown={onKeyDown}>
        <div className="flex items-center gap-3">
          <Image
            src={logo}
            alt=""
            className={`flex-none rounded-sm object-cover ${
              isExisting ? 'size-11' : 'w-11 h-[33px]'
            }`}
            width={44}
            height={44}
            onError={(e) => {
              e.currentTarget.src = getFlagPath('ww');
            }}
            unoptimized
          />
          <div className="min-w-0">
            <h2
              id={titleId}
              className="m-0 text-[19px] font-extrabold tracking-[-.02em] leading-[1.25] text-balance"
            >
              {[contest.name, contest.year].filter(Boolean).join(' ')}
            </h2>
            {facts.length > 0 && (
              <p
                id={summaryId}
                className="mt-0.5 text-[13px] font-semibold leading-[1.45] text-white/75"
              >
                {facts.join(', ')}
              </p>
            )}
          </div>
        </div>

        {mode === 'open' ? (
          <>
            {hasVotes && (
              <fieldset className="mt-5">
                <legend className="mb-2 text-[14px] font-extrabold">
                  {tLoad('howToOpen')}
                </legend>
                <div className="flex flex-col gap-2">
                  {choices.map((item) => (
                    <ChoiceRow
                      key={item.value}
                      type="radio"
                      name={`${ids}-choice`}
                      checked={choice === item.value}
                      onChange={() => {
                        playHaptic({ id: 'selection' });
                        setChoice(item.value);
                      }}
                      title={item.title}
                      hint={item.hint}
                      inputRef={
                        choice === item.value ? firstChoiceRef : undefined
                      }
                    />
                  ))}
                </div>
              </fieldset>
            )}

            {showUnsaved && (
              <div className="mt-4 flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="size-2 flex-none rounded-full bg-accent"
                />
                <p className="min-w-0 flex-1 text-[13px] font-semibold leading-[1.45] text-white/85 text-pretty">
                  {tLoad('unsavedChanges', {
                    name: openContestName.trim() || activeContest?.name || '',
                  })}
                </p>
                {ownsOpenContest && (
                  <Button
                    variant="surface"
                    size="sm"
                    className="flex-none"
                    isLoading={isSaving}
                    onClick={() => void saveOpenContest()}
                  >
                    {tLoad('saveFirst')}
                  </Button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => switchMode('copy')}
              className={`${switchClassName} mt-3`}
            >
              <ChevronRight
                aria-hidden="true"
                className="mt-px size-[18px] flex-none text-white/75"
              />
              <span>{tLoad('copyInstead')}</span>
            </button>
          </>
        ) : (
          <fieldset className="mt-5">
            <legend className="text-[14px] font-extrabold">
              {tLoad('copyTitle')}
            </legend>
            <p className="mt-0.5 mb-2.5 text-[12.5px] font-semibold leading-[1.45] text-white/75 text-pretty">
              {tLoad('copyHint')}
            </p>
            <div className="flex flex-col gap-2">
              <ChoiceRow
                type="checkbox"
                checked={parts.generalInfo}
                onChange={() => togglePart('generalInfo')}
                title={tLoad('partDetails')}
                hint={tLoad('partDetailsHint')}
                inputRef={firstChoiceRef}
              />
              {showThemeRow && (
                <ChoiceRow
                  type="checkbox"
                  checked={parts.theme}
                  onChange={() => togglePart('theme')}
                  title={t('common.theme')}
                  hint={themeName}
                />
              )}
              <ChoiceRow
                type="checkbox"
                checked={parts.setup}
                onChange={() => togglePart('setup')}
                title={tLoad('partLineup')}
                hint={tLoad('partLineupHint')}
              />
              {hasVotes && (
                <ChoiceRow
                  type="checkbox"
                  checked={!!copyOptions.simulation}
                  disabled={!parts.setup}
                  onChange={() => togglePart('simulation')}
                  title={tLoad('partVotes')}
                  hint={
                    parts.setup
                      ? tLoad('partVotesHint')
                      : tLoad('partVotesNeedsLineup')
                  }
                  className="ml-7"
                />
              )}
            </div>

            {initialMode === 'open' && (
              <button
                type="button"
                onClick={() => switchMode('open')}
                className={`${switchClassName} mt-3`}
              >
                <ChevronLeft
                  aria-hidden="true"
                  className="mt-px size-[18px] flex-none text-white/75"
                />
                <span>{tLoad('openInstead')}</span>
              </button>
            )}
          </fieldset>
        )}

        {failed && (
          <p
            role="alert"
            className="mt-3 text-[13px] font-bold leading-[1.45] text-[var(--badge-red-ink)]"
          >
            {tLoad('loadFailed')}
          </p>
        )}
      </div>
    </Modal>
  );
};

export default LoadContestModal;
