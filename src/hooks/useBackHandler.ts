import { useEffect, useRef } from 'react';

import { IS_NATIVE_APP } from '@/native/platform';

/**
 * What Android's back button closes, innermost first (see
 * `src/native/backButton.ts` and docs/native-apps.md §4). Overlays that can
 * be dismissed (modals, menus, popovers, dialogs) register while open; the
 * most recently opened one handles the next press. Only the native apps read
 * the stack, so nothing registers on the website.
 */
const stack: { run: () => void }[] = [];

/**
 * Open overlays that pause keyboard shortcuts, on every platform
 * (`src/shortcuts/`): while a modal, menu or popover is open, the keys are
 * its own.
 */
let shortcutBlockers = 0;

interface Layer {
  /** What Esc does to it; a layer without one handles the key itself. */
  onEscape?: () => void;
}

/** Open overlays on every platform, the innermost last (Esc, below). */
const layers: Layer[] = [];
let escapeTarget: Layer | undefined;

/**
 * Esc closes the innermost modal (`Modal` registers with `closesOnEscape`).
 * The layer is noted as the key goes down, before any handler: a menu that
 * closes itself on the same press may be gone by the time it gets here, and
 * the modal under it has to stay.
 */
function noteEscapeTarget(event: KeyboardEvent) {
  if (event.key === 'Escape') escapeTarget = layers[layers.length - 1];
}

function runEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  const target = escapeTarget;

  escapeTarget = undefined;
  if (event.defaultPrevented || event.isComposing) return;
  if (!target?.onEscape || !layers.includes(target)) return;

  event.preventDefault();
  target.onEscape();
}

function addLayer(layer: Layer) {
  if (layers.length === 0) {
    window.addEventListener('keydown', noteEscapeTarget, true);
    document.addEventListener('keydown', runEscape);
  }
  layers.push(layer);
}

function removeLayer(layer: Layer) {
  const index = layers.indexOf(layer);

  if (index >= 0) layers.splice(index, 1);
  if (layers.length === 0) {
    window.removeEventListener('keydown', noteEscapeTarget, true);
    document.removeEventListener('keydown', runEscape);
  }
}

interface BackHandlerOptions {
  /**
   * Esc runs the handler too, while this is the innermost overlay. For
   * modals; menus and popovers have an Esc of their own.
   */
  closesOnEscape?: boolean;
  /**
   * False for layers that are controls rather than overlays (the minimal
   * view's stripe, the simulation's bottom sheet): shortcuts keep working
   * while they're open. Default true.
   */
  blocksShortcuts?: boolean;
}

/**
 * Registers `handler` for the back button while `active`. Pass a no-op to
 * make an undismissable overlay swallow the press instead of letting it close
 * what lies below. The latest `handler` is called, so it need not be stable.
 */
export function useBackHandler(
  active: boolean,
  handler: () => void,
  { blocksShortcuts = true, closesOnEscape = false }: BackHandlerOptions = {},
): void {
  const handlerRef = useRef(handler);

  handlerRef.current = handler;

  useEffect(() => {
    if (!active || !IS_NATIVE_APP) return undefined;

    const entry = { run: () => handlerRef.current() };

    stack.push(entry);

    return () => {
      const index = stack.indexOf(entry);

      if (index >= 0) stack.splice(index, 1);
    };
  }, [active]);

  useEffect(() => {
    if (!active || !blocksShortcuts) return undefined;

    const layer: Layer = closesOnEscape
      ? { onEscape: () => handlerRef.current() }
      : {};

    shortcutBlockers += 1;
    addLayer(layer);

    return () => {
      shortcutBlockers -= 1;
      removeLayer(layer);
    };
  }, [active, blocksShortcuts, closesOnEscape]);
}

/** Runs the innermost handler; false when nothing is registered. */
export function runBackHandler(): boolean {
  const top = stack[stack.length - 1];

  if (!top) return false;
  top.run();

  return true;
}

/**
 * How many dismissable overlays are open (native apps only; always 0 on the
 * website). Live updates read it to pick a quiet moment to restart.
 */
export function openOverlayCount(): number {
  return stack.length;
}

/** A modal, menu, popover or dialog is open: keyboard shortcuts wait. */
export function hasShortcutBlockingOverlay(): boolean {
  return shortcutBlockers > 0;
}
