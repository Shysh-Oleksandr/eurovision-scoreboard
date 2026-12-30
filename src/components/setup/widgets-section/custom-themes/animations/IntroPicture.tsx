import React, { useEffect, useMemo, useRef } from 'react';

import { useFittedScale } from '../editor/RowPicture';
import {
  previewFontStyle,
  type ThemePreviewLook,
} from '../preview/PreviewScene';
import { usePreviewCountry } from '../preview/usePreviewCountry';

import type { VotingCountry } from '@/models';
import { getVoterColors, preloadVoter } from '@/voteIntro/colors';
import type { VoteIntroLook } from '@/voteIntro/looks';
import { SCENES, STILL_AT } from '@/voteIntro/scenes';

/** The screen it's drawn for, then made as small as the tile. */
const WIDTH = 900;
const HEIGHT = 530;
const INSET = 80;

interface IntroPictureProps {
  look: Pick<ThemePreviewLook, 'fonts' | 'uppercaseEntryName'>;
  intro: VoteIntroLook;
  background: { color: string; image?: string };
}

/** The intro before a vote with your country's name, once it stands. */
const IntroPicture: React.FC<IntroPictureProps> = ({
  look: { fonts, uppercaseEntryName },
  intro,
  background,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const layerRef = useRef<HTMLSpanElement>(null);
  const scale = useFittedScale(ref, WIDTH) ?? 0.2;
  const country = usePreviewCountry();
  const fontStyle = useMemo(() => previewFontStyle(fonts), [fonts]);

  useEffect(() => {
    const layer = layerRef.current;
    const voter = country as VotingCountry;
    let isGone = false;
    let clear: (() => void) | undefined;

    if (!layer) return undefined;

    // Its flag's colours and the theme's font first: it's drawn once.
    void Promise.all([preloadVoter(voter), document.fonts?.ready]).then(() => {
      if (isGone) return;

      const scene = SCENES[intro]({
        layer,
        width: WIDTH,
        height: HEIGHT,
        area: {
          left: INSET,
          top: INSET / 2,
          width: WIDTH - INSET * 2,
          height: HEIGHT - INSET,
        },
        phone: false,
        voter,
        uppercase: uppercaseEntryName,
        colors: getVoterColors(voter),
        board: null,
        getNext: () => null,
      });

      scene.timeline.time(STILL_AT);
      clear = () => scene.clear();
    });

    return () => {
      isGone = true;
      clear?.();
    };
  }, [intro, country, uppercaseEntryName, fonts]);

  return (
    <span
      ref={ref}
      aria-hidden
      className="dp-te-intro"
      style={{
        ...fontStyle,
        aspectRatio: `${WIDTH} / ${HEIGHT}`,
        backgroundColor: background.color,
        backgroundImage: background.image
          ? `url("${background.image}")`
          : undefined,
      }}
    >
      <span
        ref={layerRef}
        className="dp-vote-intro"
        data-look={intro}
        style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }}
      />
    </span>
  );
};

export default React.memo(IntroPicture);
