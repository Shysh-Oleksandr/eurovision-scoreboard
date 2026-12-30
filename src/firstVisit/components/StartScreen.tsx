'use client';
import { ArrowLeft, ChevronDown, Eye, Pencil, Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

import dynamic from 'next/dynamic';

import { startFromScratch, MAX_CONTEST_NAME } from '../startFromScratch';
import { useFirstVisitStore } from '../store';

import StartRunningOrder from './StartRunningOrder';

import { PlayIcon } from '@/assets/icons/PlayIcon';
import BrandMark from '@/brandMark/BrandMark';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal/Modal';
import SegmentedTabs from '@/components/common/SegmentedTabs';
import { useReplayRealShow } from '@/components/setup/hooks/useReplayRealShow';
import { useContestField } from '@/components/setup/hub/hooks/useContestField';
import EditionPicker from '@/components/setup/hub/picker/EditionPicker';
import PickerMark from '@/components/setup/hub/picker/PickerMark';
import { useSetupUiStore } from '@/components/setup/hub/state/setupUiStore';
import { getContestKey } from '@/data/contestTypes';
import {
  buildEditionUrl,
  type EditionFile,
  type EditionSeries,
} from '@/history/editionsData';
import { hasHistoryEdition } from '@/history/editionYears.generated';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import type { Country, EventStage } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';

const ProfileModal = dynamic(
  () => import('@/components/setup/widgets-section/profile/ProfileModal'),
  { ssr: false },
);

/** The city the edition was held in; null while loading or not known. */
const useEditionCity = (series: string, year: string) => {
  const key = `${series}-${year}`;
  const [found, setFound] = useState<{ key: string; city: string } | null>(
    null,
  );

  useEffect(() => {
    if (!hasHistoryEdition(series, Number(year))) return undefined;

    let cancelled = false;

    fetch(buildEditionUrl(series as EditionSeries, Number(year)), {
      cache: 'force-cache',
    })
      .then((response) => response.json() as Promise<EditionFile>)
      .then(({ city }) => {
        if (!cancelled && city) setFound({ key, city });
      })
      // The number of countries stands alone then.
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [key, series, year]);

  return found?.key === key ? found.city : null;
};

/** "Other years" gives way to the contest's name: then its arrow alone. */
const PICK_STEPS = [{ years: 'text' }, { years: 'arrow' }] as const;
const PICK_TARGETS = { targets: '.dp-start-name' };

const QUIET_ICON =
  'grid size-[38px] flex-none place-items-center rounded-[11px] text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white';

interface StartScreenProps {
  isOpen: boolean;
  /** The setup's stages with their countries. */
  stages: EventStage[];
  /** Countries waiting for the allocation draw. */
  waiting: Country[];
  onStart: () => void;
  onOpenDraw: () => void;
}

/**
 * What a new fan sees first, in the setup's place (docs/first-visit.md §4):
 * a real contest that's ready to start, or their own. "New contest" in the
 * contest picker brings it back. Closing it opens the setup.
 */
const StartScreen: React.FC<StartScreenProps> = ({
  isOpen,
  stages,
  waiting,
  onStart,
  onOpenDraw,
}) => {
  const t = useTranslations('firstVisit');
  const tRoot = useTranslations();
  const ids = useId();
  const titleId = `${ids}-title`;
  const user = useAuthStore((state) => state.user);
  const contest = useContestField();
  const realShow = useReplayRealShow();
  const year = useGeneralStore((state) => state.year);
  const lineup = useCountriesStore((state) => state.allCountriesForYear);
  const city = useEditionCity(contest.contestType, year);
  const closeStart = useFirstVisitStore((state) => state.closeStart);
  const openLineup = useFirstVisitStore((state) => state.openLineup);
  const pickRef = useRef<HTMLDivElement>(null);
  const pickStep = useFitStep(pickRef, PICK_STEPS, PICK_TARGETS);
  const [naming, setNaming] = useState(false);
  // Back from naming a contest: the brand mark has had its animation.
  const [cameBack, setCameBack] = useState(false);
  const [name, setName] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);

  // The next "New contest" starts on the first page.
  useEffect(() => {
    if (isOpen) return;
    setNaming(false);
    setCameBack(false);
    setName('');
  }, [isOpen]);

  useEffect(() => {
    if (naming) setCameBack(true);
  }, [naming]);

  const waitingCount = waiting.length;
  const contestName = contest.current?.name ?? '';
  const undrawn = useMemo(
    () =>
      waiting.length > 0
        ? {
            contest: contestName,
            countries: [...stages.flatMap((s) => s.countries), ...waiting],
          }
        : undefined,
    [contestName, stages, waiting],
  );

  // Single-show editions have nothing to choose.
  const hasSemis = lineup.some((c) => c.semiFinalGroup);
  const count = lineup.length;

  const createEmpty = async () => {
    if (!name.trim()) return;
    openLineup();
    await startFromScratch(name);
    useSetupUiStore.getState().setPoolOpen(true);
    closeStart();
  };

  const signIn = !user && (
    <Button
      variant="surface"
      size="md"
      className="dp-act--quiet !h-[38px]"
      onClick={() => setProfileOpen(true)}
    >
      {tRoot('widgets.profile.signIn')}
    </Button>
  );

  const close = (
    <button
      type="button"
      aria-label={tRoot('common.close')}
      onClick={closeStart}
      className={`${QUIET_ICON} -mr-2`}
    >
      <X className="size-[18px]" aria-hidden="true" />
    </button>
  );

  const pickerProps = {
    title: tRoot('common.contest'),
    editions: contest.editions,
    pinned: [],
    fallbackSeries: contest.contestType,
    searchPlaceholder: tRoot('setup.eventSetupModal.picker.searchContests'),
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={closeStart}
        overlayClassName="!z-[1000]"
        containerClassName={`dp-hub dp-surface-modal !rounded-2xl 2cols:!w-[calc(100%-1.5rem)] ${
          naming ? '2cols:!max-w-[480px]' : '2cols:!max-w-[1000px]'
        }`}
        contentClassName="!p-3.5 2cols:!p-5 text-white"
        unstyledSurface
        fullScreenOnPhone
        withBlur
        ariaLabelledBy={titleId}
        snowSeed="start"
      >
        {naming ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void createEmpty();
            }}
            className="flex flex-col gap-[18px]"
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t('back')}
                onClick={() => setNaming(false)}
                className={`${QUIET_ICON} -ml-2`}
              >
                <ArrowLeft className="size-[18px]" aria-hidden="true" />
              </button>
              <h2
                id={titleId}
                className="min-w-0 flex-1 truncate text-[16px] font-extrabold tracking-[-.02em]"
              >
                {t('startEmpty')}
              </h2>
              {close}
            </div>
            <div>
              <label
                htmlFor={`${ids}-name`}
                className="mb-[7px] block text-[13.5px] font-bold"
              >
                {t('nameYours')}
              </label>
              <input
                id={`${ids}-name`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={MAX_CONTEST_NAME}
                autoFocus
                autoComplete="off"
                enterKeyHint="go"
                className="h-12 w-full rounded-xl border border-hair-2 bg-black/25 px-3.5 text-[16px] font-bold text-white caret-accent outline-none focus:border-accent"
              />
            </div>
            <Button
              onClick={() => void createEmpty()}
              variant="cta"
              size="xl"
              className="w-full justify-center !uppercase"
              disabled={!name.trim()}
            >
              {t('chooseCountries')}
            </Button>
            <p className="text-[13.5px] font-semibold leading-[1.45] text-white/80">
              {t('emptyNote')}
              {!user && (
                <>
                  {' '}
                  {t.rich('accountNote', {
                    link: (chunks) => (
                      <button
                        type="button"
                        onClick={() => setProfileOpen(true)}
                        className="font-extrabold text-white underline decoration-white/45 underline-offset-[3px] hover:decoration-white"
                      >
                        {chunks}
                      </button>
                    ),
                  })}
                </>
              )}
            </p>
          </form>
        ) : (
          <div className="dp-start">
            <div className="dp-start-top flex items-center gap-[9px]">
              <div className="dp-start-brand min-w-0 flex-1">
                <BrandMark
                  text="name"
                  height={32}
                  entrance={cameBack ? 'none' : 'play'}
                  delayMs={250}
                />
              </div>
              {signIn}
              {close}
            </div>

            <h2 id={titleId} className="dp-start-title">
              {t('playReal')}
            </h2>
            <div
              ref={pickRef}
              className="dp-start-pick"
              {...fitStepAttributes(PICK_STEPS[pickStep])}
            >
              <EditionPicker
                {...pickerProps}
                id="start-contest"
                caption={null}
                current={contest.current}
                value={contest.contestValue}
                onChange={contest.handleYearChange}
                triggerClassName="dp-act dp-start-trigger"
                triggerContent={
                  <>
                    {contest.current && (
                      <PickerMark item={contest.current} size="trigger" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="dp-start-name block truncate text-[19px] font-extrabold leading-[1.2] tracking-[-.022em]">
                        {contest.current?.name}
                      </span>
                      <span className="mt-0.5 block truncate text-[13px] font-semibold text-white/80">
                        {city
                          ? t('cityAndCountries', { city, count })
                          : t('countries', { count })}
                      </span>
                    </span>
                    <span className="flex flex-none items-center gap-1 text-[13.5px] font-extrabold">
                      <span className="dp-start-years">{t('otherYears')}</span>
                      <ChevronDown className="size-[18px]" aria-hidden="true" />
                    </span>
                  </>
                }
              />
            </div>
            {hasSemis && (
              <div className="dp-start-what">
                <span id={`${ids}-what`} className="sr-only">
                  {t('whatToPlay')}
                </span>
                <SegmentedTabs
                  tabs={[
                    { value: 'whole', label: t('wholeContest') },
                    { value: 'final', label: t('finalOnly') },
                  ]}
                  value={contest.isGfOnly ? 'final' : 'whole'}
                  onChange={() =>
                    void contest.handleYearChange(
                      getContestKey(year, contest.contestType),
                      true,
                    )
                  }
                  ariaLabelledBy={`${ids}-what`}
                  large
                  fill
                  className="flex w-full"
                />
              </div>
            )}
            <StartRunningOrder
              stage={stages.find((s) => s.countries.length)}
              undrawn={undrawn}
            />
            <Button
              variant="cta"
              size="xl"
              snowCap="start-start"
              className="dp-start-cta w-full justify-center gap-2.5 !uppercase"
              onClick={() => {
                if (waitingCount > 0) {
                  closeStart();
                  onOpenDraw();
                } else {
                  onStart();
                }
              }}
              Icon={
                waitingCount > 0 ? undefined : (
                  <PlayIcon className="size-[19px]" />
                )
              }
            >
              {waitingCount > 0
                ? tRoot('setup.allocationDraw.footerGoToDraw')
                : tRoot('common.start')}
            </Button>
            {realShow.available && (
              <Button
                variant="surface"
                size="md"
                className="dp-start-watch dp-act--quiet"
                Icon={<Eye className="size-[18px]" />}
                onClick={() => {
                  closeStart();
                  realShow.replay();
                }}
              >
                {t('watchReal')}
              </Button>
            )}

            <section className="dp-start-own">
              <h2 className="dp-start-title">{t('makeOwn')}</h2>
              <div className="grid grid-cols-2 gap-2">
                <EditionPicker
                  {...pickerProps}
                  id="start-edit"
                  caption={null}
                  value=""
                  onChange={(value) => {
                    openLineup();
                    void contest.handleYearChange(value);
                    closeStart();
                  }}
                  triggerClassName="dp-act dp-start-own-btn"
                  triggerContent={
                    <>
                      <Pencil className="size-[18px]" aria-hidden="true" />
                      <span>{t('editReal')}</span>
                    </>
                  }
                />
                <button
                  type="button"
                  className="dp-act dp-start-own-btn"
                  onClick={() => setNaming(true)}
                >
                  <Plus className="size-[18px]" aria-hidden="true" />
                  <span>{t('startEmpty')}</span>
                </button>
              </div>
            </section>
          </div>
        )}
      </Modal>
      {(profileOpen || profileLoaded) && (
        <ProfileModal
          isOpen={profileOpen}
          onClose={() => setProfileOpen(false)}
          onLoaded={() => setProfileLoaded(true)}
        />
      )}
    </>
  );
};

export default StartScreen;
