import { create } from 'zustand';

import { persist } from 'zustand/middleware';

import { useCountriesStore } from './countriesStore';
import { useGeneralStore } from './generalStore';

import { clearUserData } from '@/api/clearUserData';
import {
  api,
  ApiError,
  isNetworkError,
  setAccessTokenGetter,
  attachRefreshInterceptor,
} from '@/api/client';
import { queryClient, whenQueryCacheRestored } from '@/api/queryClient';
import { API_BASE_URL } from '@/config';
import { IS_NATIVE_APP } from '@/native/platform';
import { safeLocalStorage } from '@/state/safeLocalStorage';
import type { Profile } from '@/types/profile';

/**
 * Fired after a native-app sign-in attempt that got past the account sheet
 * (AppBootstrap shows the toast). The website reports its result through the
 * `?provider=google` / `?provider=apple` redirect instead.
 */
export const NATIVE_LOGIN_EVENT = 'dp:native-login';

/**
 * Set when the website leaves for a provider's sign-in page. Browsers keep
 * the `?provider=` redirect URL in history, so it also comes back from
 * bookmarks, new-tab tiles and address-bar suggestions; only a landing with a
 * recent marker is a sign-in started in this browser.
 */
/**
 * Token refreshes in flight. A live-update restart waits for them: a reload
 * between the server rotating the refresh token and the app storing the new
 * one would sign the user out (src/native/liveUpdate.ts).
 */
const refreshesInFlight = new Set<Promise<unknown>>();

/**
 * The refresh running now, shared by every caller: the native refresh token
 * rotates, so a second refresh sent with the same token could be refused and
 * end the session (a reconnect and a 401 retry can ask at the same moment).
 */
let currentRefresh: Promise<string | undefined> | null = null;

function trackRefresh<T>(run: () => Promise<T>): Promise<T> {
  const pending = run();

  refreshesInFlight.add(pending);
  pending
    .finally(() => refreshesInFlight.delete(pending))
    .catch(() => undefined);

  return pending;
}

/** Resolves once no token refresh is running. */
export async function waitForTokenRefreshes(): Promise<void> {
  while (refreshesInFlight.size > 0) {
    await Promise.allSettled([...refreshesInFlight]);
  }
}

const PENDING_WEB_LOGIN_KEY = 'dp:pending-web-login';
const PENDING_WEB_LOGIN_TTL_MS = 30 * 60 * 1000;

function markWebLoginPending() {
  try {
    localStorage.setItem(PENDING_WEB_LOGIN_KEY, String(Date.now()));
  } catch {
    // Storage blocked: the landing still signs in, just without error toasts.
  }
}

/** Reads and clears the marker: true when this browser started a sign-in. */
export function takePendingWebLogin(): boolean {
  try {
    const startedAt = Number(localStorage.getItem(PENDING_WEB_LOGIN_KEY));

    localStorage.removeItem(PENDING_WEB_LOGIN_KEY);

    return startedAt > 0 && Date.now() - startedAt < PENDING_WEB_LOGIN_TTL_MS;
  } catch {
    return false;
  }
}

export type AuthProvider = 'google' | 'apple';

/**
 * `unverified`: there is a stored session (and usually the persisted `user`)
 * but the server couldn't be asked about it, because the app is offline or
 * the API didn't answer. The account stays on screen; AppBootstrap restores
 * the session when the connection returns. Only a server's rejection signs
 * the user out (docs/offline-mode.md).
 */
export type SessionStatus = 'unknown' | 'verified' | 'unverified';

const nativeAuth = () => import('@/native/nativeAuth');

export interface AuthState {
  user: Profile | null;
  accessToken: string | null;
  /** Not persisted: every launch starts `unknown`. */
  sessionStatus: SessionStatus;
  isBusy: boolean;
  /** Native apps: the account sheet / token exchange is in progress. */
  isSigningIn: boolean;
  login: (provider: AuthProvider) => void;
  /**
   * Email sign-in, step 2 (`SignInDialog`): exchanges the emailed code
   * for a session, creating the account on first use. Rejects with the
   * server's error for a wrong or expired code; resolves false if the
   * session couldn't be loaded after that.
   */
  loginWithEmailCode: (
    email: string,
    code: string,
    locale: string,
  ) => Promise<boolean>;
  /**
   * Restores the session (refresh + /auth/me). `force` tries even without a
   * stored session, as right after a sign-in, and posts a failure to
   * /admin/errors unless `report` is false.
   */
  handlePostLogin: (
    force?: boolean,
    options?: { report?: boolean },
  ) => Promise<boolean>;
  refresh: () => Promise<string | undefined>;
  fetchMe: () => Promise<void>;
  logout: () => Promise<void>;
  /** Deletes the account and all of its data on the server, then signs out. */
  deleteAccount: () => Promise<void>;
}

type LoginStep = 'refresh' | 'me';

/**
 * The login toast can't say why it failed, so post the failing step and
 * response to /admin/errors: a 401 "Missing refresh token" means the browser
 * dropped the cookie, no status means the request never completed.
 */
function reportLoginFailure(step: LoginStep, error: unknown) {
  const response = error instanceof ApiError ? error.response : undefined;
  const detail =
    typeof response?.data?.message === 'string'
      ? ` ${response.data.message}`
      : '';

  api
    .post('/errors', {
      message: `Login failed at /auth/${step}: ${
        response ? `${response.status}${detail}` : 'network error'
      }`.slice(0, 300),
      stack: error instanceof Error ? error.stack : undefined,
      userDetails: {
        platform: navigator.platform,
        userAgent: navigator.userAgent,
        language: navigator.language,
        cookieEnabled: navigator.cookieEnabled,
        onLine: navigator.onLine,
      },
      generalInfo: {
        step,
        status: response?.status,
        response:
          typeof response?.data === 'string'
            ? response.data.slice(0, 500)
            : response?.data,
        error: error instanceof Error ? error.message : String(error),
      },
    })
    .catch(() => {});
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      sessionStatus: 'unknown',
      isBusy: false,
      isSigningIn: false,
      login: (provider) => {
        if (IS_NATIVE_APP) {
          void loginNatively(provider);

          return;
        }
        markWebLoginPending();
        window.location.href = `${API_BASE_URL}/auth/${provider}`;
      },
      loginWithEmailCode: async (email, code, locale) => {
        if (IS_NATIVE_APP) {
          // The apps keep the refresh token in the Keychain / Keystore, as
          // after a native Google or Apple sign-in.
          const { data } = await api.post('/auth/email/verify', {
            email,
            code,
            locale,
            native: true,
          });
          const { setRefreshToken } = await nativeAuth();

          await setRefreshToken(data.refreshToken);
          set({ accessToken: data.accessToken });
        } else {
          // The response sets the website's refresh cookie.
          const { data } = await api.post('/auth/email/verify', {
            email,
            code,
            locale,
          });

          set({ accessToken: data.accessToken });
        }

        return get().handlePostLogin(true);
      },
      handlePostLogin: async (force, { report = true } = {}) => {
        // Native: the stored refresh token, not the persisted user, says
        // whether there is a session — an offline launch clears `user`, and
        // the next online launch should still restore it.
        const hasSession = IS_NATIVE_APP
          ? !!(await (await nativeAuth()).getRefreshToken())
          : !!get().user;

        if (!hasSession && !force) return false;

        let success = false;
        let step: LoginStep = 'refresh';

        attachRefreshInterceptor(get().refresh);
        setAccessTokenGetter(() => useAuthStore.getState().accessToken);
        try {
          const token = await get().refresh();

          if (token) {
            step = 'me';
            await get().fetchMe();

            // Refetch all user-specific data after successful token refresh
            // This handles the case where the token was expired on app load
            // and queries failed with 401 before the token was refreshed
            // Invalidate by the 'user' prefix to catch all user queries
            queryClient.invalidateQueries({
              predicate: (query) => {
                const [key] = query.queryKey;

                return key === 'user';
              },
            });

            if (force) {
              success = true;
            }
          }
        } catch (e) {
          success = false;

          // Offline or unreachable: `refresh` / `fetchMe` kept the account
          // and marked the session unverified. Nothing to report either:
          // the report couldn't be sent.
          if (!isNetworkError(e)) {
            // Refresh failed (e.g., expired/invalid refresh). Ensure we clear session state.
            endSession();

            // Only a sign-in is reported: an ordinary load with a lapsed
            // session fails here routinely, and so does a saved `?provider=`
            // link opened without one.
            if (force && report) reportLoginFailure(step, e);
          }
        }
        // Strip query params after handling redirect
        const url = new URL(window.location.href);

        if (url.search) {
          // Next's own state stays: without it, Back to this entry (out of
          // History, say) reloads the page.
          window.history.replaceState(
            window.history.state,
            '',
            url.origin + url.pathname,
          );
        }

        return success;
      },
      refresh: () => {
        currentRefresh ??= trackRefresh(async () => {
          try {
            if (IS_NATIVE_APP) {
              const { getRefreshToken, setRefreshToken, clearRefreshToken } =
                await nativeAuth();
              const refreshToken = await getRefreshToken();

              if (!refreshToken) throw new Error('No refresh token');

              try {
                // The bearer header replaces the access token the client would
                // otherwise attach; a rotated token comes back in the body.
                const { data } = await api.post(
                  '/auth/refresh',
                  {},
                  { headers: { authorization: `Bearer ${refreshToken}` } },
                );

                if (data.refreshToken) await setRefreshToken(data.refreshToken);
                set({
                  accessToken: data.accessToken,
                  sessionStatus: 'verified',
                });

                return data.accessToken as string;
              } catch (e) {
                // Only a rejected token ends the session for good; offline
                // launches keep it for the next one.
                if (e instanceof ApiError && e.response.status === 401) {
                  await clearRefreshToken();
                }
                throw e;
              }
            }

            // Always attempt; backend verifies cookie and returns 401 if not present
            const { data } = await api.post('/auth/refresh', {});

            set({ accessToken: data.accessToken, sessionStatus: 'verified' });

            return data.accessToken as string;
          } catch (e) {
            if (isNetworkError(e)) {
              // No answer: the session may well be fine. Keep the account.
              set({ sessionStatus: 'unverified' });
            } else {
              // On refresh failure, clear session so UI reflects logged-out state
              endSession();
            }
            throw e;
          }
        }).finally(() => {
          currentRefresh = null;
        });

        return currentRefresh;
      },
      fetchMe: async () => {
        try {
          const { data } = await api.get('/auth/me');

          set({ user: data.user });
        } catch (e) {
          if (isNetworkError(e)) {
            set({ sessionStatus: 'unverified' });
          } else {
            // If fetching current user fails (e.g., token expired), clear session
            endSession();
          }
          throw e;
        }
      },
      logout: async () => {
        if (get().isBusy) return;
        set({ isBusy: true });
        try {
          if (IS_NATIVE_APP) {
            const { getRefreshToken, clearRefreshToken, signOutOfGoogle } =
              await nativeAuth();
            const refreshToken = await getRefreshToken();

            try {
              await api.post(
                '/auth/logout',
                undefined,
                refreshToken
                  ? { headers: { authorization: `Bearer ${refreshToken}` } }
                  : undefined,
              );
            } catch (e) {
              // Offline: sign out nothing. Deleting the token here would
              // leave it valid on the server and the account on screen.
              if (isNetworkError(e)) throw e;
              // Any answer (an already revoked token) still ends it here.
            }
            await clearRefreshToken();
            void signOutOfGoogle();
          } else {
            await api.post('/auth/logout');
          }

          clearSignedInState();
        } finally {
          set({ isBusy: false });
        }
      },
      deleteAccount: async () => {
        if (get().isBusy) return;
        set({ isBusy: true });
        try {
          // Also ends every session on the server, so there is nothing to log out.
          await api.delete('/account');

          const userId = get().user?._id;

          if (userId) {
            void import(
              '@/components/setup/widgets-section/custom-themes/draft/deviceDraft'
            ).then(({ deleteAccountDeviceDrafts }) =>
              deleteAccountDeviceDrafts(userId),
            );
          }

          if (IS_NATIVE_APP) {
            const { clearRefreshToken, signOutOfGoogle } = await nativeAuth();

            await clearRefreshToken();
            void signOutOfGoogle();
          }

          clearSignedInState();
        } finally {
          set({ isBusy: false });
        }
      },
    }),
    {
      name: 'auth-store',
      storage: safeLocalStorage(),
      partialize(state) {
        return {
          user: state.user,
          accessToken: state.accessToken,
        };
      },
    },
  ),
);

/**
 * The server refused the session (expired or revoked refresh token, deleted
 * account): show signed out and drop the account's cached data, which the
 * query cache would otherwise keep on disk (`queryPersistence.ts`).
 */
function endSession() {
  useAuthStore.setState({
    user: null,
    accessToken: null,
    sessionStatus: 'unknown',
  });
  clearUserData(queryClient);
  // A launch can end the session before the saved copy is back.
  void whenQueryCacheRestored().then(() => clearUserData(queryClient));
}

/** Drops the signed-in user's data from this device after logout or deletion. */
function clearSignedInState() {
  // Clear user data from React Query cache
  clearUserData(queryClient);

  // Clear auth state
  useAuthStore.setState({
    user: null,
    accessToken: null,
    sessionStatus: 'unknown',
  });

  // Clear user-specific data from Zustand stores
  useCountriesStore.setState({ customCountries: [] });

  // Custom blocs are account-only, so drop them; the rest of the diaspora
  // settings (custom pairs, toggles, strength) stay and keep persisting
  // locally.
  useGeneralStore.getState().setDiaspora({ customGroups: [] });

  // The account's seasons leave this device (device seasons stay), and an
  // open one of the account's closes. Loaded on demand: IndexedDB code.
  void import('@/seasons/seasonDevice').then(
    ({ clearAccountSeasonsFromDevice }) => clearAccountSeasonsFromDevice(),
  );
  void import('@/seasons/seasonStore').then(({ closeAccountSeason }) =>
    closeAccountSeason(),
  );

  // Add more store cleanups here as needed in the future:
  // e.g., useSavedEventsStore.setState({ savedEvents: [] });
}

/**
 * Native sign-in: the provider's sheet → its token → our token pair → the
 * same post-login path the website's redirect takes.
 */
async function loginNatively(provider: AuthProvider) {
  if (useAuthStore.getState().isSigningIn) return;
  useAuthStore.setState({ isSigningIn: true });

  let success: boolean | null = null;

  try {
    const { getGoogleIdToken, getAppleCredential, setRefreshToken } =
      await nativeAuth();
    let data: { accessToken: string; refreshToken: string };

    if (provider === 'apple') {
      const credential = await getAppleCredential();

      if (!credential) return; // the user dismissed the sheet
      ({ data } = await api.post('/auth/apple/native', credential));
    } else {
      const idToken = await getGoogleIdToken();

      if (!idToken) return; // the user dismissed the account sheet
      ({ data } = await api.post('/auth/google/native', { idToken }));
    }

    await setRefreshToken(data.refreshToken);
    useAuthStore.setState({ accessToken: data.accessToken });
    success = await useAuthStore.getState().handlePostLogin(true);
  } catch (error) {
    console.error(`Native ${provider} sign-in failed`, error);
    success = false;
  } finally {
    useAuthStore.setState({ isSigningIn: false });

    if (success !== null) {
      window.dispatchEvent(
        new CustomEvent(NATIVE_LOGIN_EVENT, { detail: { success } }),
      );
    }
  }
}
