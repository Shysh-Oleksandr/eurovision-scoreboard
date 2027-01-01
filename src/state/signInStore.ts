import { create } from 'zustand';

/**
 * `signIn`: sign in or sign up. `link`: add or change the signed-in
 * account's address (Account → Sign-in methods).
 */
export type SignInMode = 'signIn' | 'link';

/** What the fan was about to do; the dialog's title says it. */
export type SignInReason =
  | 'bloc'
  | 'contest'
  | 'entries'
  | 'follow'
  | 'react'
  | 'song'
  | 'year';

interface SignInState {
  isOpen: boolean;
  mode: SignInMode;
  /** `methods`: the three buttons first. `email`: straight to the address. */
  start: 'methods' | 'email';
  reason: SignInReason | null;
  close: () => void;
}

/** One sign-in dialog for the whole app (`SignInHost` in Providers). */
export const useSignInStore = create<SignInState>((set) => ({
  isOpen: false,
  mode: 'signIn',
  start: 'methods',
  reason: null,
  close: () => set({ isOpen: false }),
}));

/**
 * Asks to sign in, over whatever is open. Anything that needs an account
 * calls this instead of being disabled or answering with a toast.
 */
export const openSignIn = (reason: SignInReason | null = null) =>
  useSignInStore.setState({
    isOpen: true,
    mode: 'signIn',
    start: 'methods',
    reason,
  });

/** "Continue with email" of the buttons that stand on a screen. */
export const openEmailSignIn = () =>
  useSignInStore.setState({
    isOpen: true,
    mode: 'signIn',
    start: 'email',
    reason: null,
  });

/** Adds or changes the signed-in account's address. */
export const openEmailLink = () =>
  useSignInStore.setState({
    isOpen: true,
    mode: 'link',
    start: 'email',
    reason: null,
  });
