import { useTranslations } from 'next-intl';
import React from 'react';

import DouzeOptionsSection from '../DouzeOptionsSection';
import { useThemeDraft, useThemeDraftStore } from '../draft/ThemeDraftProvider';

import { useDraftEdits } from './useDraftEdits';

import { Checkbox } from '@/components/common/Checkbox';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { getThemeForYear } from '@/theme/themes';
import { DOUZE_POINTS_ANIMATION_MODES } from '@/theme/themeSpecifics';
import type {
  BoardAnimationMode,
  DouzePointsAnimationMode,
} from '@/theme/types';
import { VOTE_INTRO_LOOKS, type VoteIntroLook } from '@/voteIntro/looks';
import { PreviewButton } from '@/voteIntro/PreviewButton';

interface AnimationsSectionProps {
  /** An option of the 12 points animation changed: play it again. */
  onDouzeChange: () => void;
}

const AnimationsSection: React.FC<AnimationsSectionProps> = ({
  onDouzeChange,
}) => {
  const t = useTranslations();
  const { set, setOption } = useDraftEdits();
  const { fileUrls } = useThemeDraftStore();
  const {
    uppercaseEntryName,
    usePointsCountUpAnimation,
    boardAnimationMode,
    douzePointsAnimationMode,
    voteIntroLook,
  } = useThemeDraft((d) => d.options);
  const douzeOptions = useThemeDraft((d) => d.douzeOptions);
  const overrides = useThemeDraft((d) => d.overrides);
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  const { file, url } = useThemeDraft((d) => d.backgrounds.image);
  const displayBg = file ? fileUrls.urlOf(file) : url;
  const defaultColors = getThemeForYear(baseThemeYear).colors;

  return (
    <div className="space-y-3">
      <Checkbox
        id="use-points-count-up-animation"
        label={t('widgets.themes.visualDetails.usePointsCountUpAnimation')}
        labelClassName="w-full !px-0 !pt-1 !items-start"
        checked={usePointsCountUpAnimation}
        onChange={(e) =>
          setOption('usePointsCountUpAnimation', e.target.checked)
        }
      />
      <div className="grid xs:grid-cols-2 grid-cols-1 items-center xs:gap-3 gap-2">
        <CustomSelect
          options={[
            {
              label: t('widgets.themes.visualDetails.boardAnimations.flip'),
              value: 'flip',
            },
            {
              label: t('widgets.themes.visualDetails.boardAnimations.teleport'),
              value: 'teleport',
            },
          ]}
          value={boardAnimationMode}
          labelClassName="!text-base !font-medium mb-1"
          onChange={(value) =>
            setOption('boardAnimationMode', value as BoardAnimationMode)
          }
          id="board-animation-mode-select"
          label={t('widgets.themes.visualDetails.boardAnimation')}
          withIndicator={false}
        />
        <CustomSelect
          options={DOUZE_POINTS_ANIMATION_MODES.map((mode) => ({
            label: t(
              `widgets.themes.visualDetails.douzePointsAnimations.${mode}`,
            ),
            value: mode,
          }))}
          value={douzePointsAnimationMode}
          labelClassName="!text-base !font-medium mb-1"
          onChange={(value) =>
            setOption(
              'douzePointsAnimationMode',
              value as DouzePointsAnimationMode,
            )
          }
          id="douze-points-animation-mode-select"
          label={t('widgets.themes.visualDetails.douzePointsAnimation')}
          withIndicator={false}
        />
      </div>
      <div className="flex items-end gap-3">
        <CustomSelect
          options={VOTE_INTRO_LOOKS.map((look) => ({
            label: t(`simulation.voteIntro.looks.${look}`),
            value: look,
          }))}
          value={voteIntroLook}
          labelClassName="!text-base !font-medium mb-1"
          onChange={(value) =>
            setOption('voteIntroLook', value as VoteIntroLook)
          }
          id="vote-intro-look-select"
          label={t('simulation.voteIntro.title')}
          className="min-w-0 flex-1"
          withIndicator={false}
        />
        <PreviewButton
          look={voteIntroLook}
          uppercase={uppercaseEntryName}
          background={{
            color: defaultColors.appBgColor,
            image: displayBg || getThemeForYear(baseThemeYear).backgroundImage,
          }}
          dataTheme="custom-preview"
        />
      </div>
      <DouzeOptionsSection
        key={douzePointsAnimationMode}
        mode={douzePointsAnimationMode}
        options={douzeOptions}
        onChange={(next) => {
          set('douzeOptions', next);
          onDouzeChange();
        }}
        overrides={overrides}
        defaultColors={defaultColors}
        onOverridesChange={(next) => {
          set('overrides', next);
          onDouzeChange();
        }}
      />
    </div>
  );
};

export default AnimationsSection;
