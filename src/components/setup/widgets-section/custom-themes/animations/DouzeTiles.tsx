import { useTranslations } from 'next-intl';
import React, { startTransition, useEffect, useMemo, useState } from 'react';

import { useThemeDraft } from '../draft/ThemeDraftProvider';
import { usePreviewLook } from '../editor/PreviewLook';
import RowPicture, { useRowLook } from '../editor/RowPicture';

import { DOUZE_ANIMATIONS, stillOptions } from './douzeStills';

import ChoiceTiles from '@/components/common/ChoiceTiles';
import { restrictDouzeOptions } from '@/douze/options';
import { getDouzeOptionsSupport } from '@/douze/registry';
import { useDebounce } from '@/hooks/useDebounce';
import type { DouzePointsAnimationMode } from '@/theme/types';

/** The row in a tile, in its own px. */
const ROW_WIDTH = 300;
/** A slider being dragged redraws the still once it rests. */
const SETTLE_MS = 300;

/** Counts up with every new value of an object. */
const useVersion = (value: object): number => {
  const [last, setLast] = useState({ value, version: 0 });

  if (last.value !== value) setLast({ value, version: last.version + 1 });

  return last.version;
};

interface DouzeTilesProps {
  onPick: (mode: DouzePointsAnimationMode) => void;
}

/**
 * The 12 points animations, each held at its most telling moment on your own
 * row. The picked one is drawn with its options; the others as they come.
 */
const DouzeTiles: React.FC<DouzeTilesProps> = ({ onPick }) => {
  const t = useTranslations('widgets.themes.editor.animations');
  const rowLook = useRowLook(usePreviewLook());
  // A still measures its row once: another look draws it anew.
  const version = useVersion(rowLook);
  const picked = useThemeDraft((d) => d.options.douzePointsAnimationMode);
  // The rows first, what plays on them right after: a dozen take a while.
  const [hasStills, setHasStills] = useState(false);
  const options = useDebounce(
    useThemeDraft((d) => d.douzeOptions),
    SETTLE_MS,
  );
  const own = useMemo(
    () =>
      stillOptions(
        restrictDouzeOptions(options, getDouzeOptionsSupport(picked)),
      ),
    [options, picked],
  );

  useEffect(() => startTransition(() => setHasStills(true)), []);

  return (
    <ChoiceTiles
      ariaLabel={t('title')}
      columns={[2, 3]}
      value={picked}
      onChange={onPick}
      repeats
      choices={DOUZE_ANIMATIONS.map(({ mode, year, atMs }) => ({
        value: mode,
        label: t(`names.${mode}`),
        caption: String(year),
        picture: (
          <RowPicture
            key={`${version}-${mode === picked ? JSON.stringify(own) : ''}`}
            look={rowLook}
            width={ROW_WIDTH}
            show="row"
            points={299}
            douze={mode}
            douzeOptions={mode === picked ? own : null}
            douzeAtMs={hasStills ? atMs : undefined}
          />
        ),
      }))}
    />
  );
};

export default DouzeTiles;
