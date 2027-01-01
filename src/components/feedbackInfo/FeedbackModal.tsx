import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { useGeneralStore } from '../../state/generalStore';
import FramedModal from '../common/Modal/FramedModal';

import { LATEST_UPDATE_KEY, UPCOMING_FEATURES, WHATS_NEW } from './data';
import FeedbackPanel from './FeedbackPanel';
import UpdateList from './UpdateList';

import { openHelp } from '@/state/helpStore';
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
   * What's new's links to a setting and Feedback's to Help. Off over another
   * modal (Graphics), which could cover what they open.
   */
  withSettingLinks?: boolean;
}) => {
  const t = useTranslations('feedbackInfo');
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

  const openSetting = (id: string) => {
    setShowModal(false);
    useSettingsModalStore.getState().openSetting(id);
  };

  const goToHelp = () => {
    setShowModal(false);
    openHelp();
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
            <FeedbackPanel
              onOpenHelp={withSettingLinks ? goToHelp : undefined}
            />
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
