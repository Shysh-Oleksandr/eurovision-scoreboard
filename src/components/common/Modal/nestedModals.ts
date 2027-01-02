'use client';

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

interface NestedModal {
  isOpen: () => boolean;
  close: () => void;
}

type RegisterNestedModal = (modal: NestedModal) => () => void;

/** The modal this one is opened from inside (in React's tree), if any. */
export const NestedModalsContext = createContext<RegisterNestedModal | null>(
  null,
);

interface NestedModalsOptions {
  isOpen: boolean;
  /** On screen, its opening and closing animations included. */
  isMounted: boolean;
  onClose?: () => void;
}

/**
 * A modal and the ones opened from inside it. They're portaled to `<body>`,
 * so they stay on screen when this one closes under them, but they're still
 * its children in React: hiding its kept tree (`keepMounted`) would
 * disconnect their effects and leave them there with nothing to close them.
 * So the tree stays shown (`isShown`) until the last of them is gone.
 *
 * `close` is for Esc and Android's back: it closes the innermost open one.
 * The order the handlers registered in isn't enough: when a kept tree is
 * shown again with a modal open inside, the inner one registers first.
 */
export function useNestedModals({
  isOpen,
  isMounted,
  onClose,
}: NestedModalsOptions) {
  const registerInParent = useContext(NestedModalsContext);
  const nestedRef = useRef<NestedModal[]>([]);
  const [hasNested, setHasNested] = useState(false);
  const isShown = isMounted || hasNested;

  const register = useCallback<RegisterNestedModal>((modal) => {
    nestedRef.current.push(modal);
    setHasNested(true);

    return () => {
      nestedRef.current = nestedRef.current.filter((other) => other !== modal);
      setHasNested(nestedRef.current.length > 0);
    };
  }, []);

  const openNested = () =>
    nestedRef.current.filter((modal) => modal.isOpen()).pop();

  const close = () => {
    const nested = openNested();

    if (nested) nested.close();
    else onClose?.();
  };

  const self: NestedModal = {
    isOpen: () => isOpen || !!openNested(),
    close,
  };
  const selfRef = useRef(self);

  selfRef.current = self;

  // A layout effect: registered before the parent can hide its tree.
  useLayoutEffect(() => {
    if (!isShown || !registerInParent) return undefined;

    return registerInParent({
      isOpen: () => selfRef.current.isOpen(),
      close: () => selfRef.current.close(),
    });
  }, [isShown, registerInParent]);

  return { isShown, close, register };
}
