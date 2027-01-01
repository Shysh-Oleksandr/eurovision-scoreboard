import { useCallback, useEffect, useState } from 'react';

import { isImageReadable } from '../../export/exportNode';
import { designThemePicture } from '../../model/designTheme';

import type { OwnPage } from './useOwnDesign';

import { getBackgroundImageForImageGeneration } from '@/helpers/getFlagPath';

const twoFrames = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

/**
 * A theme's picture from the internet can't be saved offline: it would come
 * out grey. The design then takes its own first background, and the page
 * says so until another one is chosen.
 */
export function usePictureFallback(page: OwnPage | null) {
  const [fellBack, setFellBack] = useState(false);
  const background = page?.choices.background;

  useEffect(() => {
    if (background === 'picture') setFellBack(false);
  }, [background]);

  /** Before saving: resolves once the picture shown can be exported. */
  const ensure = useCallback(async () => {
    if (page?.choices.background !== 'picture') return;
    const url = designThemePicture(page.choices.theme);

    if (
      url &&
      (await isImageReadable(getBackgroundImageForImageGeneration(url)))
    ) {
      return;
    }
    page.choose({ background: page.own.backgrounds[0] });
    setFellBack(true);
    await twoFrames();
  }, [page]);

  return { fellBack, ensure };
}
