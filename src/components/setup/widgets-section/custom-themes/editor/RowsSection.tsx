import { useTranslations } from 'next-intl';
import React from 'react';

import type { ThemePreviewLook } from '../preview/PreviewScene';

import ChoiceTiles from './ChoiceTiles';
import EditorToggle from './EditorToggle';
import RowPicture from './RowPicture';
import SectionGroup from './SectionGroup';
import { useDraftEdits } from './useDraftEdits';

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

/** Each picture changes one option and leaves the last points out of it. */
const BESIDE = { lastPointsPosition: 'total' } as const;
const NO_FLAG = { ...BESIDE, flagShape: 'none' } as const;

/** How a row is drawn: its shape, the flag, the points, the names. */
const RowsSection: React.FC<{ look: ThemePreviewLook }> = ({ look }) => {
  const t = useTranslations('widgets.themes.editor.rows');
  const { setOption } = useDraftEdits();
  const {
    roundedCountryContainer: isRounded,
    flagShape,
    pointsContainerShape,
  } = look;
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
          columns={[2, 2]}
          value={isRounded ? 'rounded' : 'straight'}
          onChange={(value) =>
            setOption('roundedCountryContainer', value === 'rounded')
          }
          choices={(['straight', 'rounded'] as const).map((value) => ({
            value,
            label: t(value),
            picture: (
              <RowPicture
                look={look}
                change={{
                  ...BESIDE,
                  roundedCountryContainer: value === 'rounded',
                }}
                width={330}
                show="whole"
              />
            ),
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
