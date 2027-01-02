'use client';

import React, {
  Activity,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { NestedModalsContext, useNestedModals } from './nestedModals';

import { ModalSnowCap } from '@/components/effects/snow/ModalSnowCap';
import { useBackHandler } from '@/hooks/useBackHandler';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useModalFocus } from '@/hooks/useModalFocus';
import { useScrollMemory } from '@/hooks/useScrollMemory';
import { IS_NATIVE_APP } from '@/native/platform';
import { hideSplashWhenPainted } from '@/native/splash';
import { useGeneralStore } from '@/state/generalStore';
import { useCoversBackgroundVideo } from '@/theme/backgroundVideo/covers';
import { SurfaceThemeProvider, useSurfaceTheme } from '@/theme/surfaceTheme';

export const ANIMATION_DURATION = 200;

/**
 * `fullScreenOnPhone` below the `2cols` breakpoint: the box stretches to the
 * overlay (the visible viewport, whatever browser bars or PWA mode leave),
 * drops its margins/rounding, clears any top inset (none on the website
 * while the status bar is opaque; the native apps draw under it), and
 * exposes the home-indicator inset (`--safe-bottom-bar`) as
 * `--modal-safe-bottom` for the footer (`ModalBottomContent`,
 * …) to add to its padding, so the footer's own
 * background runs to the screen edge.
 */
const FULL_SCREEN_CONTAINER =
  'max-2cols:flex max-2cols:flex-col max-2cols:self-stretch max-2cols:!h-auto max-2cols:!mx-0 max-2cols:!max-w-none max-2cols:!rounded-none max-2cols:!border-0 max-2cols:[--modal-safe-bottom:var(--safe-bottom-bar)]';
const FULL_SCREEN_CONTENT =
  'max-2cols:flex-1 max-2cols:min-h-0 max-2cols:!h-auto max-2cols:!max-h-none';

interface ModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onClosed?: () => void;
  children: React.ReactNode;
  topContent?: React.ReactNode;
  bottomContent?: React.ReactNode;
  containerClassName?: string;
  contentClassName?: string;
  overlayClassName?: string;
  openDelay?: number; // Delay in milliseconds before opening the modal
  /**
   * The theme to draw in, when it isn't the app's. Everything opened from
   * inside gets it too (`surfaceTheme.tsx`); defaults to the theme of the
   * modal this one is opened from.
   */
  dataTheme?: string;
  withBlur?: boolean;
  shouldBlur?: boolean;
  fixedHeight?: boolean;
  /** Skip the default flat surface so the caller paints its own. */
  unstyledSurface?: boolean;
  /**
   * Below the `2cols` breakpoint, fill the whole screen edge to edge (see
   * `FULL_SCREEN_CONTAINER`); the content takes what `topContent` /
   * `bottomContent` leave over. For screen-like modals, not short dialogs.
   */
  fullScreenOnPhone?: boolean;
  /**
   * After the first open, keep the content mounted while closed (hidden in an
   * `<Activity>`: no effects, low-priority updates) so a modal that is
   * reopened often doesn't rebuild its whole tree each time. Hidden only once
   * the modals opened from inside are gone too (`nestedModals.ts`).
   */
  keepMounted?: boolean;
  /**
   * With `keepMounted`: reopened, every list inside is scrolled where it was
   * left (hiding the tree drops the offsets). For screens people browse and
   * come back to (the libraries, Settings, Profile, Graphics).
   */
  rememberScroll?: boolean;
  /**
   * The element that names the dialog for assistive tech (usually the
   * title). Without it, the first heading inside does.
   */
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  /**
   * Names the modal for its winter snow, so it draws the same snow every time
   * (docs/winter-effects.md). Defaults to `ariaLabelledBy`, else the modal's
   * place in the tree.
   */
  snowSeed?: string;
  /**
   * `dialog`: the small dialog's box (`Dialog`, `.dp-dialog`): its own size
   * and surface, the content unwrapped, a sheet from the bottom on phones.
   */
  variant?: 'modal' | 'dialog';
  containerStyle?: React.CSSProperties;
  /** Focus goes here on close when what opened the modal is gone by then. */
  returnFocusTo?: () => HTMLElement | null | undefined;
  ref?: React.RefObject<HTMLDivElement | null>;
}

const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  onClosed,
  children,
  topContent,
  bottomContent,
  containerClassName = '',
  contentClassName = '',
  overlayClassName = '',
  openDelay,
  ref,
  dataTheme: ownDataTheme,
  withBlur = false,
  shouldBlur = false,
  fixedHeight = false,
  unstyledSurface = false,
  fullScreenOnPhone = false,
  keepMounted = false,
  rememberScroll = false,
  ariaLabelledBy,
  ariaDescribedBy,
  snowSeed,
  variant = 'modal',
  containerStyle,
  returnFocusTo,
}) => {
  const isDialog = variant === 'dialog';
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null);
  const treeId = useId();
  const inheritedDataTheme = useSurfaceTheme();
  const dataTheme = ownDataTheme ?? inheritedDataTheme;
  // The box, for the snow on its top edge; the caller's ref gets it too.
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  const panelRef = useCallback(
    (node: HTMLDivElement | null) => {
      setPanel(node);
      if (ref) ref.current = node;
    },
    [ref],
  );
  const blurModalBackground = useGeneralStore(
    (state) => state.settings.blurModalBackground,
  );
  const [isMounted, setIsMounted] = useState(false);
  const [hasBeenMounted, setHasBeenMounted] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const nested = useNestedModals({ isOpen, isMounted, onClose });
  const scrollMemoryRef = useScrollMemory(isMounted);
  const overlayRef = isDialog
    ? setOverlay
    : keepMounted && rememberScroll
    ? scrollMemoryRef
    : undefined;

  // Android back closes the modal like a backdrop tap; one without `onClose`
  // swallows the press so it can't close whatever is underneath.
  // Esc does the same on the website.
  useBackHandler(isActive, nested.close, { closesOnEscape: true });
  useModalFocus({ isOpen, isActive, panel, returnFocusTo });
  useKeyboardHeight(overlay, isDialog && isActive);
  // The theme's background video pauses under any open modal.
  useCoversBackgroundVideo(isActive);

  // A launch into a modal (usually Event Setup): it is the first screen.
  useEffect(() => {
    if (isActive && IS_NATIVE_APP) void hideSplashWhenPainted();
  }, [isActive]);

  const isMobileInLandscape = useMediaQuery(
    '(max-height: 480px) and (orientation: landscape)',
  );

  useEffect(() => {
    let openTimeoutId: number;
    let closeTimeoutId: number;

    if (isOpen) {
      setIsMounted(true);
      setHasBeenMounted(true);
      const timeout = openDelay ?? 50;

      openTimeoutId = window.setTimeout(() => {
        setIsActive(true);
      }, timeout);
    } else {
      setIsActive(false);
      closeTimeoutId = window.setTimeout(() => {
        setIsMounted(false);
        if (onClosed) {
          onClosed();
        }
      }, ANIMATION_DURATION);
    }

    return () => {
      window.clearTimeout(openTimeoutId);
      window.clearTimeout(closeTimeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, openDelay]);

  const modalHeightStyle = useMemo(() => {
    if (isMobileInLandscape) {
      if (topContent)
        return fixedHeight
          ? '!h-[calc(80vh-140px)]'
          : '!max-h-[calc(80vh-140px)]';

      return fixedHeight
        ? '!h-[calc(80vh-100px)]'
        : '!max-h-[calc(80vh-100px)]';
    }

    return fixedHeight
      ? 'sm:!h-[calc(90vh-70px)] !h-[calc(90vh-110px)]'
      : 'md:!max-h-[calc(90vh-50px)] sm:!max-h-[calc(90vh-70px)] !max-h-[calc(90vh-110px)]';
  }, [isMobileInLandscape, topContent, fixedHeight]);

  if (!isMounted && !(keepMounted && hasBeenMounted)) {
    return null;
  }

  const modalContent = (
    <div
      ref={overlayRef}
      className={`fixed inset-0 flex items-center justify-center pl-[var(--safe-left)] pr-[var(--safe-right)] z-[100] transition-colors duration-[200ms] ${
        isActive
          ? `bg-black bg-opacity-60 ${
              (blurModalBackground && withBlur) || shouldBlur
                ? 'transform-gpu backdrop-blur-[3px]'
                : ''
            }`
          : 'bg-opacity-0'
      } ${isDialog ? 'dp-dialog-overlay' : ''} ${overlayClassName}`}
      onClick={isActive ? onClose : undefined}
      style={{ pointerEvents: isActive ? 'auto' : 'none' }}
      // Counted by the crash watch (`readContext`): trees kept after a close.
      data-kept-modal={
        keepMounted ? (nested.isShown ? 'open' : 'hidden') : undefined
      }
    >
      <div
        data-theme={dataTheme}
        data-shown={isActive}
        style={containerStyle}
        className={`text-white ${
          isDialog
            ? 'dp-dialog dp-flat'
            : `${
                unstyledSurface
                  ? 'rounded-lg'
                  : 'dp-flat rounded-2xl border border-hair-2 bg-p-950'
              } lg:max-w-5xl md:max-w-4xl md:mx-10 xs:mx-6 mx-3 w-full`
        } overflow-hidden transition-all duration-[200ms] ${
          isActive ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
        } ${
          fullScreenOnPhone
            ? // The offline strip's height (styles.css) joins the inset.
              `${FULL_SCREEN_CONTAINER} max-2cols:pt-[calc(var(--safe-top)+var(--offline-strip-h,0px))]`
            : ''
        } ${containerClassName}`}
        onClick={(e) => e.stopPropagation()}
        ref={panelRef}
        role="dialog"
        aria-modal
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        // No outline class here: the global `:focus { outline: none }` hides
        // the ring, and an `outline-*` class would make the box's
        // `transition-all` flash a white ring on every focus change inside.
        tabIndex={-1}
      >
        {topContent}
        {isDialog ? (
          children
        ) : (
          <div
            className={`overflow-y-auto md:p-6 xs:p-5 p-3 py-5 narrow-scrollbar ${modalHeightStyle} ${
              fullScreenOnPhone ? FULL_SCREEN_CONTENT : ''
            } ${contentClassName}`}
          >
            {children}
          </div>
        )}
        {bottomContent}
      </div>
      <ModalSnowCap
        panel={panel}
        isActive={isActive}
        seed={snowSeed ?? ariaLabelledBy ?? treeId}
        dataTheme={dataTheme}
      />
    </div>
  );

  // Use portal to render modal at document body level to avoid nesting issues
  return createPortal(
    <SurfaceThemeProvider dataTheme={dataTheme}>
      <NestedModalsContext.Provider value={nested.register}>
        {keepMounted ? (
          <Activity mode={nested.isShown ? 'visible' : 'hidden'}>
            {modalContent}
          </Activity>
        ) : (
          modalContent
        )}
      </NestedModalsContext.Provider>
    </SurfaceThemeProvider>,
    document.body,
  );
};

export default Modal;
