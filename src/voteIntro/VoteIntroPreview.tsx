'use client';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { getVoterColors } from './colors';
import type { VoteIntroLook } from './looks';
import { SCENES, STILL_AT } from './scenes';
import { Playback, playScene } from './scenes/play';
import { DROP_MS, LOOK_TIMES } from './timings';

import { useBackHandler } from '@/hooks/useBackHandler';
import { prefersReducedMotion } from '@/lowerPoints/entrances';
import type { VotingCountry } from '@/models';

export interface VoteIntroPreviewProps {
  look: VoteIntroLook;
  voter: VotingCountry;
  uppercase: boolean;
  /** The theme's background, which the look is drawn over. */
  background: { color: string; image?: string };
  /** `data-theme` whose colours and fonts to use, when it isn't the active one. */
  dataTheme?: string;
  /** The font variables of a theme that isn't saved yet. */
  style?: React.CSSProperties;
  onClose: () => void;
}

/** A phone gets the name nearly as wide as the screen. */
const PHONE_MAX = 600;

/**
 * Plays a look once over whatever is open (Settings, the theme editor), on
 * the theme's background. It closes by itself, on a tap, with Escape or the
 * Android back button.
 */
const VoteIntroPreview: React.FC<VoteIntroPreviewProps> = ({
  look,
  voter,
  uppercase,
  background,
  dataTheme,
  style,
  onClose,
}) => {
  const layerRef = useRef<HTMLDivElement>(null);
  const [isClosing, setIsClosing] = useState(false);
  const close = () => setIsClosing(true);

  useBackHandler(!isClosing, close);

  useLayoutEffect(() => {
    const layer = layerRef.current;

    if (!layer) return undefined;

    const { innerWidth: width, innerHeight: height } = window;
    const phone = width < PHONE_MAX;
    // About where the board would be.
    const inset = phone ? 0 : width * 0.12;
    const scene = SCENES[look]({
      layer,
      width,
      height,
      area: {
        left: inset,
        top: height * 0.08,
        width: width - inset * 2,
        height: height * 0.84,
      },
      phone,
      voter,
      uppercase,
      colors: getVoterColors(voter),
      board: null,
      getNext: () => null,
    });
    let id: number | undefined;
    let playback: Playback | undefined;

    if (prefersReducedMotion()) {
      scene.timeline.time(STILL_AT);
      id = window.setTimeout(close, LOOK_TIMES[look].exitMs);
    } else {
      playback = playScene(scene, { speed: 1, onDone: close });
    }

    return () => {
      window.clearTimeout(id);
      playback?.stop();
      scene.clear();
    };
    // One preview, one scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isClosing) return undefined;

    const id = window.setTimeout(onClose, DROP_MS);

    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClosing]);

  useEffect(() => {
    // Before the dialog under it: Escape closes the preview only.
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };

    window.addEventListener('keydown', onKeyDown, true);

    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  return createPortal(
    <div
      className={`dp-vote-intro-preview ${isClosing ? 'is-leaving' : ''} ${
        dataTheme ? '' : 'dp-theme-bg'
      }`}
      data-theme={dataTheme}
      style={{
        ...style,
        backgroundColor: background.color,
        backgroundImage: background.image
          ? `url("${background.image}")`
          : undefined,
      }}
      onClick={close}
    >
      <div
        ref={layerRef}
        className="dp-vote-intro"
        data-look={look}
        aria-hidden="true"
      />
    </div>,
    document.body,
  );
};

export default VoteIntroPreview;
