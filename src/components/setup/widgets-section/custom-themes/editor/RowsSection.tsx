import { useTranslations } from 'next-intl';
import React from 'react';

import EditorToggle from './EditorToggle';
import { usePreviewLook } from './PreviewLook';
import RowPicture from './RowPicture';
import RowShapePicture from './RowShapePicture';
import SectionGroup from './SectionGroup';
import { useDraftEdits } from './useDraftEdits';

import ChoiceTiles from '@/components/common/ChoiceTiles';
import {
  canShowLastPointsOverFlag,
  resolveLastPointsPosition,
} from '@/theme/themeSpecifics';
import type { FlagShape } from '@/theme/types';

const FLAG_SHAPES: FlagShape[] = [
  'big-rectangle',
  'small-rectangle',
  'square',
  'round',
  'round-border',
  'none',
];

/** One choice for two options, so rounded rows never touch. */
const SHAPES = {
  straight: { roundedCountryContainer: false, rowsTogether: false },
  together: { roundedCountryContainer: false, rowsTogether: true },
  rounded: { roundedCountryContainer: true, rowsTogether: false },
} as const;
const ROW_SHAPES = ['straight', 'together', 'rounded'] as const;

const shapeOf = (isRounded: boolean, rowsTogether: boolean) => {
  if (isRounded) return 'rounded';

  return rowsTogether ? 'together' : 'straight';
};

/** Each picture changes one option and leaves the last points out of it. */
const BESIDE = { lastPointsPosition: 'total' } as const;
const NO_FLAG = { ...BESIDE, flagShape: 'none' } as const;

/** How a row is drawn: its shape, the flag, the points, the names. */
const RowsSection: React.FC = () => {
  const look = usePreviewLook();
  const t = useTranslations('widgets.themes.editor.rows');
  const { setOption, setOptions } = useDraftEdits();
  const {
    roundedCountryContainer: isRounded,
    rowsTogether,
    flagShape,
    pointsContainerShape,
  } = look;
  const shape = shapeOf(isRounded, rowsTogether);
  const canCoverFlag = canShowLastPointsOverFlag(flagShape, isRounded);
  /** "Over the flag" is drawn with a row that can do it. */
  const covered = canCoverFlag
    ? {}
    : ({
        roundedCountryContainer: false,
        flagShape: 'big-rectangle',
      } as const);

  return (
    <>
      <SectionGroup title={t('shape')}>
        <ChoiceTiles
          ariaLabel={t('shape')}
          columns={[3, 3]}
          value={shape}
          onChange={(value) => setOptions(SHAPES[value])}
          choices={ROW_SHAPES.map((value) => ({
            value,
            label: t(value),
            picture: <RowShapePicture look={look} change={SHAPES[value]} />,
          }))}
        />
      </SectionGroup>

      <SectionGroup title={t('flag')}>
        <ChoiceTiles
          ariaLabel={t('flag')}
          columns={[3, 6]}
          value={flagShape}
          onChange={(value) => setOption('flagShape', value)}
          choices={FLAG_SHAPES.map((value) => ({
            value,
            label: t(`flags.${value}`),
            picture: (
              <RowPicture
                look={look}
                change={{ ...BESIDE, flagShape: value }}
                width={300}
                show="start"
                zoom={0.86}
                lastPoints={null}
              />
            ),
          }))}
        />
      </SectionGroup>

      <SectionGroup
        title={t('points')}
        hint={isRounded ? t('noCurvedEdge') : undefined}
      >
        <ChoiceTiles
          ariaLabel={t('points')}
          columns={[3, 3]}
          // A curved edge looks square on rounded rows; the theme keeps it.
          value={
            isRounded && pointsContainerShape === 'triangle'
              ? 'square'
              : pointsContainerShape
          }
          onChange={(value) => setOption('pointsContainerShape', value)}
          choices={(['triangle', 'square', 'transparent'] as const).map(
            (value) => ({
              value,
              label: t(`boxes.${value}`),
              disabled: isRounded && value === 'triangle',
              picture: (
                <RowPicture
                  look={look}
                  change={{ ...NO_FLAG, pointsContainerShape: value }}
                  width={460}
                  show="end"
                />
              ),
            }),
          )}
        />
      </SectionGroup>

      <SectionGroup
        title={t('last')}
        hint={canCoverFlag ? undefined : t('noCover')}
      >
        <ChoiceTiles
          ariaLabel={t('last')}
          columns={[3, 3]}
          value={resolveLastPointsPosition(look)}
          onChange={(value) => setOption('lastPointsPosition', value)}
          choices={(['total', 'flag', 'flagFlip'] as const).map((value) => ({
            value,
            label: t(`positions.${value}`),
            disabled: value !== 'total' && !canCoverFlag,
            picture:
              value === 'total' ? (
                <RowPicture
                  look={look}
                  change={NO_FLAG}
                  width={460}
                  show="end"
                />
              ) : (
                <RowPicture
                  look={look}
                  change={{ ...covered, lastPointsPosition: 'flag' }}
                  width={300}
                  show="start"
                  isHalfway={value === 'flagFlip'}
                />
              ),
          }))}
        />
      </SectionGroup>

      <SectionGroup title={t('namesAndStrip')}>
        <div className="dp-te-toggles">
          <EditorToggle
            label={t('capitals')}
            pressed={look.uppercaseEntryName}
            onChange={(on) => setOption('uppercaseEntryName', on)}
          />
          <EditorToggle
            label={t('roundStrip')}
            pressed={look.isJuryPointsPanelRounded}
            onChange={(on) => setOption('isJuryPointsPanelRounded', on)}
          />
          <EditorToggle
            label={t('stripLine')}
            pressed={look.juryActivePointsUnderline}
            onChange={(on) => setOption('juryActivePointsUnderline', on)}
          />
        </div>
      </SectionGroup>
    </>
  );
};

export default RowsSection;
