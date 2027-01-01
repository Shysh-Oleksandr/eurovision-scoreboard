'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';

import { useSetAppLocale } from './AppIntlProvider';

import { setNetworkErrorMessage } from '@/api/client';
import { takePendingWebLink, webLinkToast } from '@/api/signInMethods';
import { markLatestUpdateAnnounced } from '@/components/feedbackInfo/announcedUpdate';
import OfflineStrip from '@/components/offline/OfflineStrip';
import { toast } from '@/helpers/toast';
import { useActiveContestSync } from '@/hooks/useActiveContestSync';
import { useActiveThemeSync } from '@/hooks/useActiveThemeSync';
import { useFullscreen } from '@/hooks/useFullscreen';
import { openShareLink, useShareLinks } from '@/hooks/useShareLinks';
import { useStatusBarThemeColor } from '@/hooks/useStatusBarThemeColor';
import { useThemeSetup } from '@/hooks/useThemeSetup';
import { normalizeLocale } from '@/i18n/catalog';
import { getStoredLocale } from '@/i18n/nativeLocale';
import { installAppLinkHandler } from '@/native/appLinks';
import { installBackButtonHandler } from '@/native/backButton';
import { startDisplaySizeSync } from '@/native/displaySizeSync';
import { liveUpdateBoot, startLiveUpdateChecks } from '@/native/liveUpdate';
import { IS_NATIVE_APP } from '@/native/platform';
import {
  isOffline,
  onReconnect,
  startConnectivityMonitor,
} from '@/state/connectivityStore';
import { useCountriesStore } from '@/state/countriesStore';
import {
  NATIVE_LOGIN_EVENT,
  takePendingWebLogin,
  useAuthStore,
} from '@/state/useAuthStore';

// Dev-only palette tuning panel (`?palette`, see /dev/palette-lab). The branch
// is constant-false in production builds, so the chunk is compiled out.
const PaletteDevPanel =
  process.env.NODE_ENV === 'development'
    ? dynamic(() => import('@/components/dev/palette/PaletteDevPanel'), {
        ssr: false,
      })
    : null;

// Live-update prompts and blocking screens; the chunk only loads in the apps.
const LiveUpdateNotices = IS_NATIVE_APP
  ? dynamic(() => import('@/components/liveUpdate/LiveUpdateNotices'), {
      ssr: false,
    })
  : null;

// The one-time toast after an update brings a new What's new entry; apps only.
const WhatsNewToast = IS_NATIVE_APP
  ? dynamic(() => import('@/components/feedbackInfo/WhatsNewToast'), {
      ssr: false,
    })
  : null;

// The apps' Display size, before anything renders: the first screen lays
// out at the saved size (src/native/displaySize.ts).
if (IS_NATIVE_APP && typeof window !== 'undefined') startDisplaySizeSync();

export default function AppBootstrap() {
  useFullscreen();
  useThemeSetup();
  useActiveThemeSync();
  useActiveContestSync();
  useShareLinks();
  useStatusBarThemeColor();

  const t = useTranslations('widgets.profile');
  const tOffline = useTranslations('offline');
  const { handlePostLogin, user } = useAuthStore();
  const setInitialCountriesForYear = useCountriesStore(
    (state) => state.setInitialCountriesForYear,
  );
  const router = useRouter();
  const setAppLocale = useSetAppLocale();
  const hasSyncedPreferredLocaleRef = useRef(false);

  // Before the session restore below: the restore's own outcome feeds it.
  useEffect(() => {
    startConnectivityMonitor();
  }, []);

  // The error every request without an answer carries (`NetworkError`), so
  // existing error toasts say "offline" in the user's language.
  useEffect(() => {
    setNetworkErrorMessage(tOffline('requestFailed'));
  }, [tOffline]);

  // A session restored offline stays on screen unverified
  // (`sessionStatus`); finish the restore once the API answers again, or on
  // returning to the app.
  useEffect(() => {
    const restoreIfUnverified = () => {
      if (
        useAuthStore.getState().sessionStatus === 'unverified' &&
        !isOffline()
      ) {
        void useAuthStore.getState().handlePostLogin();
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') restoreIfUnverified();
    };
    const stopWatching = onReconnect(restoreIfUnverified);

    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopWatching();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Initialize countries once on first load
  useEffect(() => {
    const initKey = 'countries_initialized';
    const hasBeenInitialized = localStorage.getItem(initKey);

    if (!hasBeenInitialized) {
      localStorage.setItem(initKey, 'true');
      // A first launch has nothing new to announce (WhatsNewToast).
      if (IS_NATIVE_APP) markLatestUpdateAnnounced();
      setInitialCountriesForYear('2026', {
        force: true,
        contestType: 'esc',
      });
    }
  }, [setInitialCountriesForYear]);

  useEffect(() => {
    const handleLogin = async () => {
      // A launch that switches to a downloaded live update reloads the
      // WebView; a session restore cut off mid-rotation would lose the new
      // refresh token.
      if (IS_NATIVE_APP) await liveUpdateBoot();

      const url = new URL(window.location.href);

      // A website connect (Edit profile → Sign-in methods) came back from
      // Google or Apple; the session itself didn't change.
      if (url.searchParams.has('link')) {
        // Next's own state stays: without it, Back to this entry (out of
        // History, say) reloads the page.
        window.history.replaceState(
          window.history.state,
          '',
          url.origin + url.pathname,
        );

        const message = takePendingWebLink()
          ? webLinkToast(
              url.searchParams.get('link'),
              url.searchParams.get('result'),
            )
          : null;

        await handlePostLogin();
        if (message) {
          toast(t(`signInMethods.${message.key}`), { type: message.type });
        }

        return;
      }

      if (url.searchParams.has('provider')) {
        window.history.replaceState(
          window.history.state,
          '',
          url.origin + url.pathname,
        );

        const startedHere = takePendingWebLogin();

        // The backend redirects with `error` when the provider's answer
        // failed verification; any earlier session still stands.
        if (url.searchParams.has('error')) {
          if (startedHere) toast(t('error'), { type: 'error' });
          handlePostLogin();

          return;
        }

        // A saved `?provider=` link, or a sign-in whose marker didn't
        // survive (blocked storage): try quietly, and greet only a session
        // that wasn't there before.
        if (!startedHere) {
          const wasSignedIn = !!useAuthStore.getState().user;
          const success = await handlePostLogin(true, { report: false });

          if (success && !wasSignedIn) {
            toast(t('success'), { type: 'success' });
          }

          return;
        }

        const success = await handlePostLogin(true);

        if (success) {
          toast(t('success'), {
            type: 'success',
          });
        } else {
          toast(t('error'), {
            type: 'error',
          });
        }

        return;
      }

      handlePostLogin();
    };

    handleLogin();
  }, [handlePostLogin, t]);

  useEffect(() => {
    if (!IS_NATIVE_APP) return;

    // Reports a previous session that crashed; first, so a crash later in
    // this launch still finds the record (docs/native-apps.md §14).
    void import('@/native/crashWatch').then(({ startCrashWatch }) =>
      startCrashWatch(),
    );
    void installBackButtonHandler();
    void installAppLinkHandler(openShareLink);
    startLiveUpdateChecks();
  }, []);

  // Native apps sign in without a redirect; the store reports the outcome.
  useEffect(() => {
    if (!IS_NATIVE_APP) return undefined;

    const onNativeLogin = (event: Event) => {
      const { success } = (event as CustomEvent<{ success: boolean }>).detail;

      toast(t(success ? 'success' : 'error'), {
        type: success ? 'success' : 'error',
      });
    };

    window.addEventListener(NATIVE_LOGIN_EVENT, onNativeLogin);

    return () => window.removeEventListener(NATIVE_LOGIN_EVENT, onNativeLogin);
  }, [t]);

  useEffect(() => {
    const preferred = user?.preferredLocale;

    // Only sync once per session and only when there's no explicit locale
    // cookie yet. This avoids fighting with user changes via LanguageSelector.
    if (hasSyncedPreferredLocaleRef.current || !preferred) {
      return;
    }

    if (typeof document === 'undefined') return;

    // Native: same rule, with the saved in-app choice standing in for the
    // cookie (IntlProvider writes a cookie on every render there, so its
    // presence means nothing).
    if (IS_NATIVE_APP) {
      hasSyncedPreferredLocaleRef.current = true;

      if (!getStoredLocale()) setAppLocale(normalizeLocale(preferred));

      return;
    }

    const hasLocaleCookie = document.cookie
      .split(';')
      .map((c) => c.trim())
      .some((c) => c.startsWith('locale='));

    if (hasLocaleCookie) {
      hasSyncedPreferredLocaleRef.current = true;

      return;
    }

    (async () => {
      try {
        await fetch('/api/locale', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ locale: preferred }),
        });
        hasSyncedPreferredLocaleRef.current = true;
        router.refresh();
      } catch (error) {
        console.error('Failed to sync preferred locale', error);
      }
    })();
  }, [user?.preferredLocale, router, setAppLocale]);

  return (
    <>
      <OfflineStrip />
      {LiveUpdateNotices && <LiveUpdateNotices />}
      {WhatsNewToast && <WhatsNewToast />}
      {PaletteDevPanel && <PaletteDevPanel />}
    </>
  );
}
