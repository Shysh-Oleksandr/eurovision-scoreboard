'use client';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef } from 'react';

import ComboChip from './ComboChip';
import ComboField from './ComboField';
import { useContestField } from './hooks/useContestField';
import { useThemeField } from './hooks/useThemeField';
import EditionPicker from './picker/EditionPicker';
import ProfileButton from './ProfileButton';

import { SettingsIcon } from '@/assets/icons/SettingsIcon';
import SyncIcon from '@/assets/icons/SyncIcon';
import { TrophyIcon } from '@/assets/icons/TrophyIcon';
import Button from '@/components/common/Button';
import FeedbackInfoButton from '@/components/feedbackInfo/FeedbackInfoButton';
import HelpButton from '@/components/help/HelpButton';
import {
  getContestKey,
  CONTEST_TYPE_NAMES,
  CONTEST_TYPE_SHORT_NAMES,
  parseContestKey,
} from '@/data/contestTypes';
import { useFirstVisitStore } from '@/firstVisit/store';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { INITIAL_YEAR } from '@/state/generalStore';

/** Built-in JESC / ESC Asia themes read "JESC 2025" instead of a bare year. */
const themeDisplayLabel = (value: string) => {
  const { year, contestType } = parseContestKey(value);

  return contestType === 'esc'
    ? year
    : `${CONTEST_TYPE_SHORT_NAMES[contestType]} ${year}`;
};

/**
 * One row while the buttons fit beside both combos at their narrowest (the
 * combos' names truncate, so they don't decide it); otherwise the phone
 * layout (the combos share the first row, the rest stretch across the
 * second); on narrow screens the profile button shrinks to the avatar, and
 * where even that leaves no room for the word Settings, it's the gear alone.
 * See `.dp-hub-header` in styles.css.
 */
const HEADER_STEPS = [
  { layout: 'row', profile: 'full', settings: 'full' },
  { layout: 'stack', profile: 'full', settings: 'full' },
  { layout: 'stack', profile: 'avatar', settings: 'full' },
  { layout: 'stack', profile: 'full', settings: 'icon' },
] as const;

type SetupHubHeaderProps = {
  openSettingsModal: () => void;
};

/**
 * Header: Contest combo (+ Grand Final only chip), Theme combo (+ sync chip)
 * and the Profile / Settings / Help / Feedback cluster.
 */
export const SetupHubHeader: React.FC<SetupHubHeaderProps> = ({
  openSettingsModal,
}) => {
  const t = useTranslations();
  const contest = useContestField();
  const theme = useThemeField();
  const ref = useRef<HTMLDivElement>(null);
  const step = useFitStep(ref, HEADER_STEPS);

  // The caption inside each combo names it. Phones get the short form (ESC,
  // "Custom") so the caption never truncates.
  const caption = (short: string, full: string) => (
    <>
      <span className="2cols:hidden">{short}</span>
      <span className="hidden 2cols:inline">{full}</span>
    </>
  );
  // While a season is open the combo still changes contest: it says so.
  const contestCaption = contest.inSeason
    ? t('seasons.caption')
    : contest.activeContest || contest.isOwnContest
    ? caption(t('common.custom'), t('setup.eventSetupModal.customContest'))
    : caption(
        CONTEST_TYPE_SHORT_NAMES[contest.contestType],
        CONTEST_TYPE_NAMES[contest.contestType],
      );
  const themeCaption = theme.customTheme
    ? caption(t('common.custom'), t('setup.eventSetupModal.customTheme'))
    : t('common.theme');

  return (
    <div
      ref={ref}
      className="dp-hub-header"
      {...fitStepAttributes(HEADER_STEPS[step])}
    >
      <ComboField
        chip={
          <ComboChip
            icon={<TrophyIcon className="size-4" />}
            title={t('setup.eventSetupModal.grandFinalOnly')}
            disabledTitle={t(
              'setup.eventSetupModal.gfOnlyDisabledForSavedContest',
            )}
            active={contest.isGfOnly}
            disabled={!!contest.activeContest}
            onClick={contest.handleGfOnlyChange}
          />
        }
      >
        <EditionPicker
          id="year-select-box"
          title={t('common.contest')}
          caption={contestCaption}
          current={contest.current}
          currentLabel={
            contest.activeContest ||
            contest.isOwnContest ||
            !contest.current?.year
              ? undefined
              : String(contest.current.year)
          }
          value={contest.contestValue}
          editions={contest.editions}
          pinned={contest.pinned}
          onChange={contest.handleYearChange}
          withNationalFinals
          footer={(close) => (
            <Button
              variant="surface"
              size="lg"
              className="mt-2.5 w-full justify-center"
              Icon={<Plus className="size-[18px]" />}
              onClick={() => {
                close();
                // On the newest edition, as a new fan finds it.
                void contest.handleYearChange(
                  getContestKey(INITIAL_YEAR, 'esc'),
                  contest.isGfOnly,
                  useFirstVisitStore.getState().openStart,
                );
              }}
            >
              {t('firstVisit.newContest')}
            </Button>
          )}
          fallbackSeries={contest.contestType}
          searchPlaceholder={t('setup.eventSetupModal.picker.searchContests')}
        />
      </ComboField>

      <ComboField
        chip={
          <ComboChip
            icon={<SyncIcon className="size-4" />}
            title={t('setup.eventSetupModal.syncThemeToContestYear')}
            active={theme.syncEnabled}
            onClick={theme.toggleSync}
          />
        }
      >
        <EditionPicker
          id="theme-select-box"
          title={t('common.theme')}
          caption={themeCaption}
          current={theme.current}
          currentLabel={
            theme.customTheme ? undefined : themeDisplayLabel(theme.themeValue)
          }
          value={theme.themeValue}
          editions={theme.editions}
          pinned={theme.pinned}
          onChange={theme.handleThemeChange}
          fallbackSeries={theme.contestType}
          searchPlaceholder={t('setup.eventSetupModal.picker.searchThemes')}
        />
      </ComboField>

      <div className="dp-hub-tools">
        <ProfileButton className="dp-hub-tool-grow" />
        <Button
          onClick={(e) => {
            e.stopPropagation();
            openSettingsModal();
          }}
          variant="surfaceStrong"
          size="lg"
          className="dp-hub-tool-grow dp-hub-settings justify-center group"
          aria-label={t('common.settings')}
          Icon={
            <SettingsIcon className="size-[19px] flex-none group-hover:rotate-90 transition-transform duration-500 ease-in-out" />
          }
        >
          <span className="dp-hub-settings-label">{t('common.settings')}</span>
        </Button>
        <HelpButton />
        <FeedbackInfoButton />
      </div>
    </div>
  );
};

export default SetupHubHeader;
