import { useCallback, useEffect, useRef, type RefObject } from 'react';

import { noteCrumb } from '@/native/crashWatch/crumbs';
import { IS_NATIVE_APP } from '@/native/platform';

/**
 * Crumbs for the apps' crash reports while a stage's board mounts (ticket
 * 11): iPhones die 2–10 s after a stage starts, and the 5 s samples can't
 * say how far the board got. `board:mounted` once its rows are in the page,
 * `board:images` once their images are decoded, `board:fonts` once the fonts
 * are ready, each with the time since the mount. The returned `onFlipStart`
 * (the Flipper's `onStart`) notes the stage's first FLIP move, `board:flip`.
 * The entrance notes itself (`board:entrance` / `board:entered`,
 * `useBoardAnimations`).
 */
export function useBoardMountCrumbs(
  stageId: string | undefined,
  rows: number,
  boardMode: string,
  douzeMode: string,
  containerRef: RefObject<HTMLElement | null>,
) {
  // Read at the mount; later changes don't make a new mount.
  const facts = useRef({ rows, boardMode, douzeMode });

  facts.current = { rows, boardMode, douzeMode };

  const mountedAt = useRef(0);
  const flipped = useRef(false);

  useEffect(() => {
    if (!IS_NATIVE_APP || !stageId) return undefined;

    const startedAt = performance.now();

    mountedAt.current = startedAt;
    flipped.current = false;
    const since = () => `${Math.round(performance.now() - startedAt)}ms`;
    const { rows: count, boardMode: board, douzeMode: douze } = facts.current;
    let cancelled = false;

    noteCrumb(`board:mounted ${count} rows ${board} ${douze}`);

    const images = Array.from(
      containerRef.current?.querySelectorAll('img') ?? [],
    );

    void Promise.all(
      images.map((image) =>
        typeof image.decode === 'function'
          ? image.decode().catch(() => undefined)
          : undefined,
      ),
    ).then(() => {
      if (!cancelled) noteCrumb(`board:images ${images.length} ${since()}`);
    });
    void document.fonts?.ready.then(() => {
      if (!cancelled)
        noteCrumb(`board:fonts ${document.fonts.size} ${since()}`);
    });

    return () => {
      cancelled = true;
    };
  }, [stageId, containerRef]);

  return useCallback(() => {
    if (!IS_NATIVE_APP || flipped.current) return;
    flipped.current = true;
    noteCrumb(
      `board:flip ${Math.round(performance.now() - mountedAt.current)}ms`,
    );
  }, []);
}
