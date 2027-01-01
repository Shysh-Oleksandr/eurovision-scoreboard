import { useEffect, useRef } from 'react';
import { create } from 'zustand';

/**
 * Things only their own screen can open (their state is local): Help asks,
 * the screen answers with `useHelpRequest` once it's there.
 */
export type HelpRequest =
  | 'addStage'
  | 'contestDetails'
  | 'countryPool'
  | 'nationalFinals'
  | 'newEntry'
  | 'setUpFirstStage';

interface HelpState {
  /** The Help window (`HelpHost`, over the setup or the show). */
  isOpen: boolean;
  request: HelpRequest | null;
  close: () => void;
}

export const useHelpStore = create<HelpState>(() => ({
  isOpen: false,
  request: null,
  close: () => useHelpStore.setState({ isOpen: false }),
}));

export const openHelp = () => useHelpStore.setState({ isOpen: true });

/** Asks a screen of the setup, which may still be on its way in. */
export const requestFromHelp = (request: HelpRequest) =>
  useHelpStore.setState({ request });

/** Runs `handler` once when Help asks for `request`. */
export const useHelpRequest = (
  request: HelpRequest,
  handler: () => void,
  enabled = true,
) => {
  const isAsked = useHelpStore((state) => state.request === request) && enabled;
  const handlerRef = useRef(handler);

  handlerRef.current = handler;

  useEffect(() => {
    if (!isAsked) return;

    useHelpStore.setState({ request: null });
    handlerRef.current();
  }, [isAsked]);
};
