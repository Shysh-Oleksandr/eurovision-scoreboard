import {
  createContext,
  RefObject,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';

import type { TextElement } from '../model/design';

import { useLayoutSignal } from './layoutSignal';

/**
 * Changed texts shrink until they fit (docs/graphics-studio.md §9, "Long
 * texts"): a picked country's name is rarely as long as the maker's. Only a
 * design's page and the publish dialog provide this, and only for texts whose
 * words were changed: everything else is drawn as it was saved, unmeasured.
 */

/** Never smaller than this share of the maker's size; then it wraps. */
export const MIN_TEXT_FIT = 0.5;
const STEP = 0.5;

export interface TextFitResult {
  /** The size it's drawn at, in design px. */
  size: number;
  /** False: even the smallest size breaks a word or runs out of the box. */
  fits: boolean;
}

interface TextFitScope {
  /** Text element id → what its maker saved there. */
  saved: ReadonlyMap<string, string>;
  onFit?: (id: string, result: TextFitResult) => void;
}

export const TextFitContext = createContext<TextFitScope | null>(null);

/**
 * Hears the size of every text that always fits (`fit: 'shrink'`), for
 * whoever saves the design (model/shownAs.ts).
 */
export const ShrinkFitContext = createContext<
  ((id: string, size: number) => void) | null
>(null);

/** A text that always fits gets down to this share of its largest size. */
export const MIN_SHRINK_FIT = 0.3;

/**
 * The largest size from `max` down to `minShare` of it (half) that fits, in
 * half pixels.
 * `fitsAt` is asked a few times: a larger size never fits where a smaller one
 * doesn't.
 */
export function largestFitting(
  max: number,
  fitsAt: (size: number) => boolean,
  minShare = MIN_TEXT_FIT,
): TextFitResult {
  if (fitsAt(max)) return { size: max, fits: true };
  const min = max * minShare;

  if (!fitsAt(min)) return { size: min, fits: false };
  let low = 0;
  let high = Math.ceil((max - min) / STEP);

  // `min + low * STEP` fits, `min + high * STEP` doesn't.
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);

    if (fitsAt(min + middle * STEP)) low = middle;
    else high = middle;
  }

  return { size: min + low * STEP, fits: true };
}

/** A line may stick out of its box by this much of itself (the maker's does). */
const LINE_SLACK = 0.15;

/** How many lines of the maker's size a box holds; at least one. */
export const linesIn = (
  height: number | undefined,
  lineHeight: number,
): number =>
  height === undefined
    ? 1
    : Math.max(1, Math.floor(height / lineHeight + LINE_SLACK));

/**
 * Lays the text out in a hidden copy of its own element, so the font, the
 * letter case and the line height are what's drawn. Layout sizes don't know
 * the preview's zoom: the result is the same at any.
 */
function measureIn(
  shown: HTMLElement,
  el: TextElement,
  measure: (
    words: HTMLElement,
    linesAt: (size: number) => number,
    width: number,
  ) => TextFitResult,
): TextFitResult {
  const probe = shown.cloneNode(true) as HTMLElement;
  const words = probe.firstElementChild as HTMLElement;

  probe.setAttribute('aria-hidden', 'true');
  Object.assign(probe.style, {
    position: 'absolute',
    visibility: 'hidden',
    pointerEvents: 'none',
    // A long word sticks out instead of breaking, so it shows.
    overflowWrap: 'normal',
    fontSize: `${el.fontSize}px`,
  });
  shown.after(probe);
  try {
    const linesAt = (size: number) => {
      probe.style.fontSize = `${size}px`;

      return Math.round(words.offsetHeight / (size * el.lineHeight));
    };

    return measure(words, linesAt, probe.clientWidth + 1);
  } finally {
    probe.remove();
  }
}

const measureFit = (
  shown: HTMLElement,
  el: TextElement,
  saved: string,
): TextFitResult =>
  measureIn(shown, el, (words, linesAt, width) => {
    words.textContent = saved;
    const room = Math.max(
      linesIn(el.h, el.fontSize * el.lineHeight),
      linesAt(el.fontSize),
    );

    words.textContent = el.text;

    return largestFitting(
      el.fontSize,
      (size) => linesAt(size) <= room && words.offsetWidth <= width,
    );
  });

/**
 * Kept free of a line's width: an export lays the words out again, a fraction
 * of a pixel wider, and must not break them elsewhere.
 */
const EXPORT_SLACK = 0.01;

const measureShrink = (shown: HTMLElement, el: TextElement): TextFitResult =>
  measureIn(shown, el, (words, linesAt, full) => {
    const most = el.lines ?? 1;
    const width = Math.floor(full * (1 - EXPORT_SLACK));

    words.style.width = `${width}px`;

    words.textContent = el.text;

    return largestFitting(
      el.maxSize ?? el.fontSize,
      (size) => {
        const lines = linesAt(size);

        return (
          lines <= most &&
          // A word wider than the box sticks out of it.
          words.scrollWidth <= width &&
          (!el.maxHeight || lines * size * el.lineHeight <= el.maxHeight)
        );
      },
      MIN_SHRINK_FIT,
    );
  });

/** The text's own font has loaded (or never will). */
function useFontReady(ref: RefObject<HTMLElement | null>, text: string) {
  const [ready, setReady] = useState('');
  const isReady = ready !== '';

  useEffect(() => {
    const node = ref.current;

    if (!node || isReady) return undefined;
    let left = false;
    const { fontWeight, fontFamily } = getComputedStyle(node);
    const done = () => {
      if (!left) setReady(text || ' ');
    };

    document.fonts.load(`${fontWeight} 20px ${fontFamily}`, text).then(
      // One frame for the new font to be laid out in.
      () => requestAnimationFrame(done),
      done,
    );

    return () => {
      left = true;
    };
    // Asked once: a font doesn't unload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady]);

  return isReady;
}

/** The maker's words of a text that was changed, else undefined. */
export function useChangedText(el: TextElement): string | undefined {
  const scope = useContext(TextFitContext);
  const saved = scope?.saved.get(el.id);

  return saved !== undefined && saved !== el.text && el.text.trim()
    ? saved
    : undefined;
}

/**
 * The fitted size of a changed text. Measured before the browser paints, so
 * typing never shows it too large; again once its font has loaded, until when
 * exports wait (`pending`).
 */
export function useTextFit(
  ref: RefObject<HTMLElement | null>,
  el: TextElement,
  saved: string,
): { size: number; pending: boolean } {
  const scope = useContext(TextFitContext);
  const ready = useFontReady(ref, el.text);
  const [fit, setFit] = useState<TextFitResult>({
    size: el.fontSize,
    fits: true,
  });
  const onFit = scope?.onFit;
  const key = useMemo(
    () =>
      JSON.stringify([
        el.text,
        saved,
        el.fontSize,
        el.fontWeight,
        el.lineHeight,
        el.uppercase,
        el.w,
        el.h,
        el.fontSlot,
        el.font,
      ]),
    [el, saved],
  );

  useLayoutEffect(() => {
    if (!ref.current) return;
    const next = measureFit(ref.current, el, saved);

    setFit((prev) =>
      prev.size === next.size && prev.fits === next.fits ? prev : next,
    );
    if (ready) onFit?.(el.id, next);
    // `key` holds everything of `el` that changes the result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, onFit]);

  return { size: fit.size, pending: !ready };
}

/** The size of a text that always fits; `pending` until its font has loaded. */
export function useShrinkFit(
  ref: RefObject<HTMLElement | null>,
  el: TextElement,
): TextFitResult & { pending: boolean } {
  const onFit = useContext(ShrinkFitContext);
  const signal = useLayoutSignal();
  const ready = useFontReady(ref, el.text);
  const [fit, setFit] = useState<TextFitResult>({
    size: el.fontSize,
    fits: true,
  });
  const key = JSON.stringify([
    el.text,
    el.maxSize ?? el.fontSize,
    el.fontWeight,
    el.lineHeight,
    el.uppercase,
    el.w,
    el.lines,
    el.maxHeight,
    el.fontSlot,
    el.font,
  ]);

  useLayoutEffect(() => {
    if (!ref.current) return;
    const next = measureShrink(ref.current, el);

    setFit((prev) =>
      prev.size === next.size && prev.fits === next.fits ? prev : next,
    );
    if (ready) onFit?.(el.id, next.size);
    // `key` holds everything of `el` that changes the result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, onFit]);

  // The editor measures its elements again, and waits for this on opening.
  useEffect(() => {
    if (ready) signal();
  }, [ready, fit.size, signal]);

  return { ...fit, pending: !ready };
}
