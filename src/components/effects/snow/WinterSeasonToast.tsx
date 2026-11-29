'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { isWinterSeason, winterSeasonKey } from './season';

import { toastWithAction } from '@/components/common/ToastBody';
import { useGeneralStore } from '@/state/generalStore';

/** After the first screen settles and account preferences have loaded. */
const SHOW_AFTER_MS = 4000;

/**
 * Once per winter and device (docs/winter-effects.md), on the first visit
 * from 1 December:
 * - with winter effects off: "Winter effects are back", with Turn on (to
 *   `auto`, so the snow stops again in spring; with both parts, the falling
 *   snow and the snow on panels, switched off, it turns both back on);
 * - on `auto` with at least one part on: the snow has started by itself,
 *   with Turn off.
 * Nothing with them always on.
 */
const WinterSeasonToast = () => {
  const t = useTranslations('settings.winterToast');

  useEffect(() => {
    const now = new Date();

    if (!isWinterSeason(now)) return undefined;
    const season = winterSeasonKey(now);

    if (useGeneralStore.getState().settings.winterToastSeason === season) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      // Read now: signing in may have brought the account's choice.
      const { settings, setSettings } = useGeneralStore.getState();

      if (settings.winterToastSeason === season) return;
      setSettings({ winterToastSeason: season });

      const anyPartOn =
        settings.winterSnowfall !== false || settings.winterSnowCaps !== false;

      if (settings.winterEffects === 'off') {
        toastWithAction({
          type: 'info',
          message: t('backMessage'),
          action: t('turnOn'),
          doneLabel: t('turnedOn'),
          onAction: () =>
            useGeneralStore.getState().setSettings({
              winterEffects: 'auto',
              ...(anyPartOn
                ? {}
                : { winterSnowfall: true, winterSnowCaps: true }),
            }),
        });
      } else if (settings.winterEffects === 'auto' && anyPartOn) {
        toastWithAction({
          type: 'info',
          message: t('autoMessage'),
          action: t('turnOff'),
          doneLabel: t('turnedOff'),
          onAction: () =>
            useGeneralStore.getState().setSettings({ winterEffects: 'off' }),
        });
      }
    }, SHOW_AFTER_MS);

    return () => window.clearTimeout(timer);
  }, [t]);

  return null;
};

export default WinterSeasonToast;
