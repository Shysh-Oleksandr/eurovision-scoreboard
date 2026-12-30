'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { isWinterSeason, winterSeasonKey } from './season';

import { toastWithAction } from '@/components/common/ToastBody';
import { promotionsWait, useFirstVisitStore } from '@/firstVisit/store';
import { useCountriesStore } from '@/state/countriesStore';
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
  // A new fan hears about it after their first winner (firstVisit/store.ts),
  // back in the setup: not over the winner itself.
  const isNew = useFirstVisitStore((state) => state.isNew);
  const isFirstShowDue = useFirstVisitStore(promotionsWait);
  const isSetupOpen = useCountriesStore((state) => state.eventSetupModalOpen);
  const waits = isFirstShowDue || (isNew && !isSetupOpen);

  useEffect(() => {
    if (waits) return undefined;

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
  }, [t, waits]);

  return null;
};

export default WinterSeasonToast;
