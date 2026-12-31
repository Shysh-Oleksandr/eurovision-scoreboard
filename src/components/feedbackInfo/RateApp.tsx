import { useTranslations } from 'next-intl';
import React from 'react';

import { StoreLinkButton } from '@/components/appPromo/StoreLinks';
import { type AppStore, STORE_REVIEW_URLS } from '@/config/appStores';
import { nativePlatform } from '@/native/platform';

/** This app's store; both in `yarn dev:native` in a desktop browser. */
const storesForThisApp = (): AppStore[] => {
  const platform = nativePlatform();

  if (platform === 'ios') return ['app-store'];
  if (platform === 'android') return ['google-play'];

  return ['app-store', 'google-play'];
};

/**
 * Feedback → a link to the store's review form, in the apps. Always there, unlike the system's rating
 * prompt (src/native/review), which the stores throttle. A plain link with
 * no question before it, as both stores require.
 */
const RateApp: React.FC = () => {
  const t = useTranslations('feedbackInfo');

  return (
    <section className="mt-7">
      <h3 className="text-[15px] font-extrabold leading-[1.3] tracking-[-0.01em]">
        {t('rateCardTitle')}
      </h3>
      <p className="mt-1 max-w-[58ch] text-[14px] font-medium leading-[1.5] text-white/80 text-pretty">
        {t('rateCardText')}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {storesForThisApp().map((store) => (
          <StoreLinkButton
            key={store}
            store={store}
            href={STORE_REVIEW_URLS[store]}
            newTab
          />
        ))}
      </div>
    </section>
  );
};

export default RateApp;
