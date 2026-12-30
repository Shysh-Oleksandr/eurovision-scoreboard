import { useTranslations } from 'next-intl';
import React from 'react';

import { useThemeDraft } from '../draft/ThemeDraftProvider';

import { useDraftEdits } from './useDraftEdits';

import { Checkbox } from '@/components/common/Checkbox';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import {
  canShowLastPointsOverFlag,
  LAST_POINTS_POSITIONS,
} from '@/theme/themeSpecifics';
import type { FlagShape, LastPointsPosition } from '@/theme/types';

const RowsSection: React.FC = () => {
  const t = useTranslations();
  const { setOption } = useDraftEdits();
  const {
    uppercaseEntryName,
    pointsContainerShape,
    lastPointsPosition,
    flagShape,
    juryActivePointsUnderline,
    isJuryPointsPanelRounded,
    roundedCountryContainer,
  } = useThemeDraft((d) => d.options);

  return (
    <div className="space-y-3">
      <Checkbox
        id="rounded-country-container"
        label={t('widgets.themes.visualDetails.roundedCountryContainer')}
        labelClassName="w-full !px-0 !pt-1 !items-start"
        checked={roundedCountryContainer}
        onChange={(e) => setOption('roundedCountryContainer', e.target.checked)}
      />
      <Checkbox
        id="uppercase-entry-name"
        label={t('widgets.themes.visualDetails.uppercaseEntryName')}
        labelClassName="w-full !px-0 !pt-1 !items-start"
        checked={uppercaseEntryName}
        onChange={(e) => setOption('uppercaseEntryName', e.target.checked)}
      />
      <Checkbox
        id="jury-active-points-underline"
        label={t('widgets.themes.visualDetails.juryActivePointsUnderline')}
        labelClassName="w-full !px-0 !pt-1 !items-start"
        checked={juryActivePointsUnderline}
        onChange={(e) =>
          setOption('juryActivePointsUnderline', e.target.checked)
        }
      />
      <Checkbox
        id="jury-points-panel-rounded"
        label={t('widgets.themes.visualDetails.juryPointsPanelRounded')}
        labelClassName="w-full !px-0 !pt-1 !items-start"
        checked={isJuryPointsPanelRounded}
        onChange={(e) =>
          setOption('isJuryPointsPanelRounded', e.target.checked)
        }
      />
      <div className="grid xs:grid-cols-2 grid-cols-1 items-center xs:gap-3 gap-2">
        <CustomSelect
          options={[
            {
              label: t(
                'widgets.themes.visualDetails.pointsContainerShapes.curvedEdge',
              ),
              value: 'triangle',
            },
            {
              label: t(
                'widgets.themes.visualDetails.pointsContainerShapes.square',
              ),
              value: 'square',
            },
            {
              label: t(
                'widgets.themes.visualDetails.pointsContainerShapes.transparent',
              ),
              value: 'transparent',
            },
          ]}
          value={pointsContainerShape}
          labelClassName="!text-base !font-medium mb-1"
          onChange={(value) =>
            setOption(
              'pointsContainerShape',
              value as 'triangle' | 'square' | 'transparent',
            )
          }
          id="points-container-shape-select"
          label={t('widgets.themes.visualDetails.pointsContainerShapes.title')}
          withIndicator={false}
        />
        <CustomSelect
          options={[
            {
              label: t(
                'widgets.themes.visualDetails.flagShapes.largeRectangle',
              ),
              value: 'big-rectangle',
            },
            {
              label: t(
                'widgets.themes.visualDetails.flagShapes.smallRectangle',
              ),
              value: 'small-rectangle',
            },
            {
              label: t('widgets.themes.visualDetails.flagShapes.square'),
              value: 'square',
            },
            {
              label: t('widgets.themes.visualDetails.flagShapes.circle'),
              value: 'round',
            },
            {
              label: t(
                'widgets.themes.visualDetails.flagShapes.circleWithBorder',
              ),
              value: 'round-border',
            },
            {
              label: t('widgets.themes.visualDetails.flagShapes.none'),
              value: 'none',
            },
          ]}
          value={flagShape}
          labelClassName="!text-base !font-medium mb-1"
          onChange={(value) => setOption('flagShape', value as FlagShape)}
          id="flag-shape-select"
          label={t('widgets.themes.visualDetails.flagShapes.title')}
          withIndicator={false}
        />
        {/* Over the flag needs a flag and square rows. */}
        {canShowLastPointsOverFlag(flagShape, roundedCountryContainer) && (
          <CustomSelect
            options={LAST_POINTS_POSITIONS.map((position) => ({
              label: t(
                `widgets.themes.visualDetails.lastPointsPositions.${position}`,
              ),
              value: position,
            }))}
            value={lastPointsPosition}
            labelClassName="!text-base !font-medium mb-1"
            onChange={(value) =>
              setOption('lastPointsPosition', value as LastPointsPosition)
            }
            id="last-points-position-select"
            label={t('widgets.themes.visualDetails.lastPointsPositions.title')}
            withIndicator={false}
          />
        )}
      </div>
    </div>
  );
};

export default RowsSection;
