import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { useGeneralStore } from '../../state/generalStore';
import FramedModal from '../common/Modal/FramedModal';

import { LATEST_UPDATE_KEY, UPCOMING_FEATURES, WHATS_NEW } from './data';
import RateAppCard from './RateAppCard';
import type { UpdateSetting } from './types';
import UpdateList from './UpdateList';

import { FilledHeartIcon } from '@/assets/icons/FilledHeartIcon';
import GitHubIcon from '@/assets/icons/GitHubIcon';
import {
  CREDITS_URL,
  PRIVACY_POLICY_URL,
  TERMS_OF_USE_URL,
} from '@/helpers/shareUrl';
import { IS_NATIVE_APP } from '@/native/platform';
import { useSettingsModalStore } from '@/state/settingsModalStore';

export type FeedbackTab = 'feedback' | 'whats-new' | 'upcoming';

/**
 * Feedback, What's new and Upcoming in the modal frame: the tabs beside the
 * title, else (and on phones) in the bar at the bottom. What's new carries a
 * dot until it's been seen. It stays after the first open, so coming back
 * from a setting finds the list where it was.
 */
const FeedbackModal = ({
  showModal,
  setShowModal,
  onLoaded,
  initialTab = 'feedback',
  withSettingLinks = true,
}: {
  showModal: boolean;
  setShowModal: (show: boolean) => void;
  onLoaded?: () => void;
  initialTab?: FeedbackTab;
  /**
   * What's new's links to a setting. Off over another modal (Graphics),
   * which could cover the Settings they open.
   */
  withSettingLinks?: boolean;
}) => {
  // const locale = useLocale();
  const t = useTranslations('feedbackInfo');
  const tCommon = useTranslations('common');
  const [activeTab, setActiveTab] = useState<FeedbackTab>(initialTab);
  // Before this visit counts as one: entries after it are marked New.
  const [seenBefore] = useState(
    () => useGeneralStore.getState().lastSeenUpdate,
  );
  const setLastSeenUpdate = useGeneralStore((state) => state.setLastSeenUpdate);
  const setShouldShowNewChangesIndicator = useGeneralStore(
    (state) => state.setShouldShowNewChangesIndicator,
  );
  const shouldShowNewChangesIndicator = useGeneralStore(
    (state) => state.shouldShowNewChangesIndicator,
  );

  // Handle "What's New" tab activation
  useEffect(() => {
    if (activeTab === 'whats-new' && LATEST_UPDATE_KEY) {
      setLastSeenUpdate(LATEST_UPDATE_KEY);
      setShouldShowNewChangesIndicator(false);
    }

    onLoaded?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, setLastSeenUpdate, setShouldShowNewChangesIndicator]);

  const openSetting = ({ category, id }: UpdateSetting) => {
    setShowModal(false);
    useSettingsModalStore.getState().openAt(category, id);
  };

  const tabs = [
    { label: t('feedback'), value: 'feedback' as const },
    {
      label: (
        <span className="relative">
          {t('whatsNew')}
          {shouldShowNewChangesIndicator && (
            <span
              aria-hidden="true"
              className="absolute -right-2.5 top-0 size-1.5 rounded-full bg-accent"
            />
          )}
        </span>
      ),
      value: 'whats-new' as const,
    },
    { label: t('upcomingFeatures'), value: 'upcoming' as const },
  ];

  // const translationIssueTemplate = `
  //   Language: ${locale}

  //   Wrong translation:
  //   -

  //   Correct translation:
  //   -

  //   Reason:
  //   -
  // `;

  return (
    <FramedModal
      isOpen={showModal}
      onClose={() => setShowModal(false)}
      title={t('title')}
      tabs={{
        items: tabs,
        value: activeTab,
        onChange: setActiveTab,
        placement: 'bar',
      }}
      withBlur
      keepMounted
      widthClassName="2cols:!w-[min(100%,780px)] 2cols:!max-w-[780px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[640px] 2cols:!min-h-[420px]"
      renderPanel={(tab) => (
        <div className="text-base">
          {tab === 'feedback' && (
            <div className="lg:pt-2">
              <p className="mb-2 font-medium">{t('foundBug')}</p>

              <p className="mb-3">
                {t('openIssueOnGitHub')}{' '}
                <a
                  href="https://github.com/Shysh-Oleksandr/eurovision-scoreboard/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-300 hover:text-primary-400 underline font-medium"
                >
                  <GitHubIcon className="w-5 h-5 inline-block mr-1 mb-1" />
                  GitHub
                </a>{' '}
                {t('orEmailMe')}{' '}
                <a
                  href="mailto:sasha.shysh23@gmail.com"
                  className="text-primary-300 hover:text-primary-400 underline font-medium"
                >
                  sasha.shysh23@gmail.com
                </a>
              </p>
              {/* <div className="mb-3 sm:gap-3 gap-2 flex items-center">
              <p>
                {t.rich('gitHubDiscussions', {
                  a: (chunks) => (
                    <a
                      href="https://github.com/Shysh-Oleksandr/eurovision-scoreboard/discussions"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary-300 hover:text-primary-400 underline font-medium"
                    >
                      {chunks}
                    </a>
                  ),
                })}
              </p>
            </div> */}
              <p className="mb-3 text-white/70 text-base">
                <a
                  href={PRIVACY_POLICY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-300 hover:text-primary-400 underline font-medium"
                >
                  {tCommon('privacyPolicy')}
                </a>
                {' · '}
                <a
                  href={TERMS_OF_USE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-300 hover:text-primary-400 underline font-medium"
                >
                  {tCommon('termsOfUse')}
                </a>
                {' · '}
                <a
                  href={CREDITS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-300 hover:text-primary-400 underline font-medium"
                >
                  {tCommon('credits')}
                </a>
              </p>
              {/* The apps leave out the donation card: an in-app donation link
                counts as an unpaid digital purchase (App Store 3.1.1). They
                link to the store's review form instead. */}
              {IS_NATIVE_APP && (
                <>
                  <div className="h-px bg-white/10 my-5" />
                  <RateAppCard />
                </>
              )}
              {!IS_NATIVE_APP && (
                <>
                  {/* Divider */}
                  <div className="h-px bg-white/10 my-5" />

                  <div className="border border-white/10 border-solid rounded-xl bg-primary-800/60 pt-[18px] px-5 pb-5">
                    <div className="flex items-center gap-2 mb-[11px]">
                      <FilledHeartIcon className="w-6 h-6 flex-shrink-0 text-[#FF5E5B]" />
                      <span className="font-bold">
                        {t('donationCardTitle')}
                      </span>
                    </div>
                    <p className="text-white/70 text-base leading-[1.70] mb-[7px]">
                      {t('donationCardIntro')}
                    </p>
                    <p className="text-white/70 text-base leading-[1.70] mb-[17px]">
                      {t('donationCardSupport')}
                    </p>
                    <a
                      href="https://www.patreon.com/c/douzepoints"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-center gap-[9px] rounded-[9px] px-5 py-[10px] text-white text-[13px] font-bold tracking-[0.09em] uppercase whitespace-nowrap hover:opacity-[0.88] transition-opacity"
                      style={{ backgroundColor: '#FF5E5B' }}
                    >
                      <Heart className="w-5 h-5" />
                      {t('supportOnPatreon')}
                    </a>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'whats-new' && (
            <UpdateList
              items={WHATS_NEW}
              compact
              seenBefore={seenBefore}
              onOpenSetting={withSettingLinks ? openSetting : undefined}
            />
          )}

          {tab === 'upcoming' && (
            <div>
              <UpdateList items={UPCOMING_FEATURES} />
              <p className="text-white/70 text-sm font-medium mt-4">
                * {t('datesAreApproximate')}
              </p>
            </div>
          )}
        </div>
      )}
    />
  );
};

export default FeedbackModal;
