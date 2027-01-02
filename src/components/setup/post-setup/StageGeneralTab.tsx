'use client';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId } from 'react';

import StagePointsSection from './general/StagePointsSection';
import StageToggle from './general/StageToggle';

import { PointsSystemController } from '@/components/settings/pointsSystem/useGlobalPointsSystemController';
import CombineBySelect from '@/components/setup/event-stage/CombineBySelect';
import { CombineBy, JuryAnnouncement, StageVotingMode } from '@/models';
import { hasTelevoteRound } from '@/state/scoreboard/televoteGiving';

const VOTING_MODES = [
  StageVotingMode.JURY_AND_TELEVOTE,
  StageVotingMode.TELEVOTE_ONLY,
  StageVotingMode.JURY_ONLY,
  StageVotingMode.COMBINED,
] as const;

export const VOTING_MODE_LABEL_KEYS = {
  [StageVotingMode.JURY_AND_TELEVOTE]: 'juryAndTelevote',
  [StageVotingMode.TELEVOTE_ONLY]: 'televoteOnly',
  [StageVotingMode.JURY_ONLY]: 'juryOnly',
  [StageVotingMode.COMBINED]: 'combined',
} as const;

interface StageGeneralTabProps {
  controller: PointsSystemController;
  /** The points differ from Settings' (stored as this stage's own). */
  pointsOverridden: boolean;
  onUseSettingsPoints: () => void;
  votingMode: StageVotingMode;
  onVotingModeChange: (mode: StageVotingMode) => void;
  /** Combined stages: how the halves make each ballot. */
  combineBy: CombineBy;
  onCombineByChange: (value: CombineBy) => void;
  enablePredefinedVotes: boolean | undefined;
  globalEnablePredefinedVotes: boolean;
  onEnablePredefinedVotesChange: (v: boolean | undefined) => void;
  /** The televote country by country (docs/televote-by-country.md). */
  televoteByCountry: boolean | undefined;
  globalTelevoteByCountry: boolean;
  onTelevoteByCountryChange: (v: boolean | undefined) => void;
  /** The stage sends entries on, so its qualifiers can be picked. */
  canPickQualifiers: boolean;
  pickQualifiers: boolean | undefined;
  globalPickQualifiers: boolean;
  onPickQualifiersChange: (v: boolean | undefined) => void;
  /** A national final's stage (docs/jurors.md): how its jury announces. */
  canChooseJuryAnnouncement?: boolean;
  juryAnnouncement?: JuryAnnouncement;
  onJuryAnnouncementChange?: (value: JuryAnnouncement) => void;
  /** Settings' scale countdown, which All at once replaces on this stage. */
  juryScaleRevealOn?: boolean;
}

/**
 * How the stage votes: the voting mode (the stage editor's well, with the
 * hint that explains it), predefined votes, picking the qualifiers (a stage
 * that sends entries on), and the points. Each setting that can follow
 * Settings says whether it does.
 */
const StageGeneralTab: React.FC<StageGeneralTabProps> = ({
  controller,
  pointsOverridden,
  onUseSettingsPoints,
  votingMode,
  onVotingModeChange,
  combineBy,
  onCombineByChange,
  enablePredefinedVotes,
  globalEnablePredefinedVotes,
  onEnablePredefinedVotesChange,
  televoteByCountry,
  globalTelevoteByCountry,
  onTelevoteByCountryChange,
  canPickQualifiers,
  pickQualifiers,
  globalPickQualifiers,
  onPickQualifiersChange,
  canChooseJuryAnnouncement = false,
  juryAnnouncement = 'each',
  onJuryAnnouncementChange,
  juryScaleRevealOn = false,
}) => {
  const t = useTranslations('setup');
  const ids = useId();
  const votingId = `${ids}-voting`;
  const votingHintId = `${ids}-voting-hint`;
  const predefinedHintId = `${ids}-predefined-hint`;
  const pickHintId = `${ids}-pick-hint`;
  const byCountryHintId = `${ids}-by-country-hint`;
  const announceId = `${ids}-announce`;
  const announceHintId = `${ids}-announce-hint`;
  const showsAnnouncement =
    canChooseJuryAnnouncement && votingMode !== StageVotingMode.TELEVOTE_ONLY;
  const announceLabel = (value: JuryAnnouncement) =>
    t(value === 'together' ? 'stageSetup.juryTogether' : 'stageSetup.juryEach');

  const votingLabel = (mode: StageVotingMode) =>
    t(`eventStageModal.${VOTING_MODE_LABEL_KEYS[mode] ?? 'juryAndTelevote'}`);

  const ownPredefined = enablePredefinedVotes !== undefined;
  const effectivePredefined =
    enablePredefinedVotes ?? globalEnablePredefinedVotes;

  const predefinedStatus = ownPredefined
    ? t(
        effectivePredefined
          ? 'stageSetup.predefinedOwnOn'
          : 'stageSetup.predefinedOwnOff',
      )
    : t(
        globalEnablePredefinedVotes
          ? 'stageSetup.predefinedFollowsOn'
          : 'stageSetup.predefinedFollowsOff',
      );

  const effectiveByCountry = televoteByCountry ?? globalTelevoteByCountry;
  // The words are about the switch, whichever it is.
  const byCountryStatus = t(
    `stageSetup.pickQualifiers${
      televoteByCountry === undefined ? 'Follows' : 'Own'
    }${effectiveByCountry ? 'On' : 'Off'}`,
  );

  const ownPick = pickQualifiers !== undefined;
  const effectivePick = pickQualifiers ?? globalPickQualifiers;
  const pickStatus = ownPick
    ? t(
        effectivePick
          ? 'stageSetup.pickQualifiersOwnOn'
          : 'stageSetup.pickQualifiersOwnOff',
      )
    : t(
        globalPickQualifiers
          ? 'stageSetup.pickQualifiersFollowsOn'
          : 'stageSetup.pickQualifiersFollowsOff',
      );

  return (
    <div className="flex max-w-[700px] flex-col">
      <div>
        {/* The native select covers the well: the OS picker on phones,
            arrow keys and type-ahead on desktop. */}
        <label
          htmlFor={votingId}
          className="dp-field relative flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <span className="text-[12px] font-semibold leading-none text-white/75">
              {t('eventStageModal.votingMode')}
            </span>
            <span className="truncate text-[16px] font-bold leading-[1.3] md:text-[14.5px]">
              {votingLabel(votingMode)}
            </span>
          </span>
          <ChevronDown
            className="size-[18px] flex-none text-white/75"
            aria-hidden="true"
          />
          <select
            id={votingId}
            value={votingMode}
            onChange={(e) =>
              onVotingModeChange(e.target.value as StageVotingMode)
            }
            aria-label={t('eventStageModal.votingMode')}
            aria-describedby={votingHintId}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          >
            {VOTING_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {votingLabel(mode)}
              </option>
            ))}
          </select>
        </label>
        <p id={votingHintId} className="dp-ss-hint">
          {t(`eventStageModal.votingModeHint.${votingMode}`)}
        </p>
        {votingMode === StageVotingMode.COMBINED && (
          <CombineBySelect
            value={combineBy}
            onChange={onCombineByChange}
            hintClassName="dp-ss-hint"
          />
        )}
      </div>

      {/* How the mode's televote runs, so right under the mode. */}
      {hasTelevoteRound(votingMode) && (
        <div className="mt-3.5">
          <StageToggle
            label={t('stageSetup.televoteByCountry')}
            pressed={effectiveByCountry}
            describedBy={byCountryHintId}
            onChange={(next) =>
              onTelevoteByCountryChange(
                next !== globalTelevoteByCountry ? next : undefined,
              )
            }
          />
          <p id={byCountryHintId} className="dp-ss-hint">
            {t('stageSetup.televoteByCountryHint')} {byCountryStatus}
          </p>
        </div>
      )}

      <div className="mt-3.5">
        <StageToggle
          label={t('stageSetup.predefined')}
          pressed={effectivePredefined}
          describedBy={predefinedHintId}
          onChange={(next) =>
            onEnablePredefinedVotesChange(
              next !== globalEnablePredefinedVotes ? next : undefined,
            )
          }
        />
        <p id={predefinedHintId} className="dp-ss-hint">
          {t('stageSetup.predefinedHint')} {predefinedStatus}
        </p>
      </div>

      {showsAnnouncement && (
        <div className="mt-3.5">
          {/* The voting mode's well: the jury's way of announcing. */}
          <label
            htmlFor={announceId}
            className="dp-field relative flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
              <span className="text-[12px] font-semibold leading-none text-white/75">
                {t('stageSetup.juryAnnouncement')}
              </span>
              <span className="truncate text-[16px] font-bold leading-[1.3] md:text-[14.5px]">
                {announceLabel(juryAnnouncement)}
              </span>
            </span>
            <ChevronDown
              className="size-[18px] flex-none text-white/75"
              aria-hidden="true"
            />
            <select
              id={announceId}
              value={juryAnnouncement}
              onChange={(e) =>
                onJuryAnnouncementChange?.(e.target.value as JuryAnnouncement)
              }
              aria-label={t('stageSetup.juryAnnouncement')}
              aria-describedby={announceHintId}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            >
              {(['each', 'together'] as const).map((value) => (
                <option key={value} value={value}>
                  {announceLabel(value)}
                </option>
              ))}
            </select>
          </label>
          <p id={announceHintId} className="dp-ss-hint">
            {t(
              juryAnnouncement === 'together'
                ? 'stageSetup.juryTogetherHint'
                : 'stageSetup.juryEachHint',
            )}
            {juryAnnouncement === 'together' && juryScaleRevealOn
              ? ` ${t('stageSetup.juryTogetherScaleNote')}`
              : ''}
          </p>
        </div>
      )}

      {canPickQualifiers && (
        <div className="mt-3.5">
          <StageToggle
            label={t('stageSetup.pickQualifiers')}
            pressed={effectivePick}
            describedBy={pickHintId}
            onChange={(next) =>
              onPickQualifiersChange(
                next !== globalPickQualifiers ? next : undefined,
              )
            }
          />
          <p id={pickHintId} className="dp-ss-hint">
            {t('stageSetup.pickQualifiersHint')} {pickStatus}
          </p>
        </div>
      )}

      <hr className="my-5 border-0 border-t border-white/10" />

      <StagePointsSection
        controller={controller}
        stage={{
          overridden: pointsOverridden,
          onUseSettings: onUseSettingsPoints,
        }}
        votingMode={votingMode}
      />
    </div>
  );
};

export default StageGeneralTab;
