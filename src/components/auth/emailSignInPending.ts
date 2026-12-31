import type { SignInMode } from '@/state/signInStore';

/**
 * The code request in flight, kept in localStorage so that reopening the
 * dialog (after a reload, or the app being killed while the user was in
 * their mail app) lands on the code step instead of sending another email.
 * Signing in and adding an address keep separate entries.
 */

const STORAGE_KEYS: Record<SignInMode, string> = {
  signIn: 'email-sign-in-pending',
  link: 'email-link-pending',
};

export interface PendingEmailSignIn {
  email: string;
  /** Epoch ms when another code may be requested. */
  resendAt: number;
  /** Epoch ms when the code expires. */
  expiresAt: number;
}

export function loadPendingEmailSignIn(
  now = Date.now(),
  mode: SignInMode = 'signIn',
): PendingEmailSignIn | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[mode]);

    if (!raw) return null;
    const pending = JSON.parse(raw) as Partial<PendingEmailSignIn>;

    if (
      typeof pending.email === 'string' &&
      typeof pending.resendAt === 'number' &&
      typeof pending.expiresAt === 'number' &&
      pending.expiresAt > now
    ) {
      return pending as PendingEmailSignIn;
    }
    localStorage.removeItem(STORAGE_KEYS[mode]);
  } catch {
    // Storage blocked or a malformed entry: start from the email step.
  }

  return null;
}

export function savePendingEmailSignIn(
  pending: PendingEmailSignIn,
  mode: SignInMode = 'signIn',
) {
  try {
    localStorage.setItem(STORAGE_KEYS[mode], JSON.stringify(pending));
  } catch {
    // Not essential: only reopening the dialog loses the code step.
  }
}

export function clearPendingEmailSignIn(mode: SignInMode = 'signIn') {
  try {
    localStorage.removeItem(STORAGE_KEYS[mode]);
  } catch {
    // Nothing to clear.
  }
}
