'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { SnowfallController } from './snowfall';
import { useSnowDepthClock } from './snowStore';
import { setSnowSweepHandler } from './snowSweep';
import { useSnowCapsShown, useSnowfallShown } from './useWinterEffects';

import { useGraphicsStudioStore } from '@/graphics/state/graphicsStudioStore';
import { useIsClient } from '@/hooks/useIsClient';
import { nativePlatform } from '@/native/platform';
import { useGeneralStore } from '@/state/generalStore';

/**
 * Layers (docs/winter-effects.md): the far and middle snow under every
 * modal's backdrop (modals start at z-index 100), the near flakes above
 * every modal and the winner confetti, below the offline strip (1500),
 * sheets, menus and toasts.
 */
const BACK_Z = 99;
const NEAR_Z = 1250;

/**
 * Every frame of snow makes Android's WebView put the whole screen together
 * again, about two CPU cores at 60 fps on a mid-range phone.
 */
const ANDROID_APP_FPS = 30;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

interface SnowfallAnimationProps {
  /** A show is on screen: the snow on the edges builds up meanwhile. */
  showRunning: boolean;
}

/**
 * The falling snow while it shows (`useSnowfallShown`). Not with
 * reduced motion and not over the graphics editor. The drawing code
 * (`snowfall.ts`) loads only when the snow starts.
 */
const SnowfallAnimation: React.FC<SnowfallAnimationProps> = ({
  showRunning,
}) => {
  const isOn = useSnowfallShown();
  const capsShown = useSnowCapsShown();
  const isClient = useIsClient();
  const intensity = useGeneralStore(
    (state) => state.settings.snowFallIntensity,
  );
  const editorOpen = useGraphicsStudioStore((state) => state.editorOpen);
  const [reduceMotion, setReduceMotion] = useState(false);
  const backRef = useRef<HTMLCanvasElement>(null);
  const nearRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<SnowfallController | null>(null);
  const intensityRef = useRef(intensity);

  intensityRef.current = intensity;
  // The snow on the edges builds up while a show runs.
  useSnowDepthClock(capsShown && showRunning);

  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const update = () => setReduceMotion(query.matches);

    update();
    query.addEventListener('change', update);

    return () => query.removeEventListener('change', update);
  }, []);

  const isActive = isClient && isOn && !reduceMotion && !editorOpen;

  useEffect(() => {
    if (!isActive) return undefined;
    let cancelled = false;

    void import('./snowfall').then(({ startSnowfall }) => {
      if (cancelled || !backRef.current || !nearRef.current) return;
      controllerRef.current = startSnowfall(
        backRef.current,
        nearRef.current,
        intensityRef.current,
        nativePlatform() === 'android' ? ANDROID_APP_FPS : undefined,
      );
      setSnowSweepHandler((from, to) => controllerRef.current?.sweep(from, to));
    });

    return () => {
      cancelled = true;
      setSnowSweepHandler(null);
      controllerRef.current?.destroy();
      controllerRef.current = null;
    };
  }, [isActive]);

  useEffect(() => {
    controllerRef.current?.setIntensity(intensity);
  }, [intensity]);

  if (!isActive) return null;

  return createPortal(
    <>
      <canvas
        ref={backRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full"
        style={{ zIndex: BACK_Z }}
      />
      <canvas
        ref={nearRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full"
        style={{ zIndex: NEAR_Z }}
      />
    </>,
    document.body,
  );
};

export default SnowfallAnimation;
