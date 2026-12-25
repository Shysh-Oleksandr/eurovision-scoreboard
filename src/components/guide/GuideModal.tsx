import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { CollapsibleSection } from '../common/CollapsibleSection';
import FramedModal from '../common/Modal/FramedModal';
import { GUIDE_RICH_TEXT_COMPONENTS } from '../common/RichText';

type GuideTab = 'start' | 'setup' | 'voting' | 'themes' | 'more';

const TAB_SECTIONS: Record<GuideTab, string[]> = {
  start: ['gettingStarted', 'signIn', 'savingContests', 'customEntries'],
  setup: [
    'yearData',
    'countryAssignment',
    'allocationDraw',
    'grandFinalOnly',
    'customStages',
    'votingModes',
    'votingCountries',
    'voterChannels',
    'runningOrder',
    'seasons',
  ],
  voting: [
    'customPointsSystem',
    'predefinedVoting',
    'oddsRandomness',
    'diasporaAffinity',
    'presentationMode',
    'pickQualifiers',
    'moreOptions',
  ],
  themes: [
    'yearThemes',
    'browseThemes',
    'customThemeBuilder',
    'customFonts',
    'soundEffects',
    'visualDetails',
  ],
  more: [
    'finalStats',
    'splitStats',
    'shareScoreboard',
    'shareStats',
    'graphics',
    'leaderboard',
    'myStats',
    'communityFollowing',
    'uiPreferences',
    'confirmations',
    'language',
    'feedback',
  ],
};

/**
 * The guide in the modal frame: the title with Start / Setup / Voting /
 * Themes / More beside it (under it when they don't fit, always on phones)
 * and ×. Each tab scrolls on its own and keeps its open sections.
 */
const GuideModal = ({
  showModal,
  setShowModal,
  onLoaded,
}: {
  showModal: boolean;
  setShowModal: (show: boolean) => void;
  onLoaded: () => void;
}) => {
  const t = useTranslations('guide');
  const [activeTab, setActiveTab] = useState<GuideTab>('start');
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const scrollToSection = (key: string) => {
    setTimeout(() => {
      sectionRefs.current[key]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }, 400);
  };

  useEffect(() => {
    onLoaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tabs = (Object.keys(TAB_SECTIONS) as GuideTab[]).map((value) => ({
    value,
    label: t(`tabs.${value}`),
  }));

  const renderTab = (tab: GuideTab) => (
    <div className="flex flex-col gap-3">
      {TAB_SECTIONS[tab].map((key) => (
        <CollapsibleSection
          key={key}
          ref={(element) => {
            sectionRefs.current[key] = element;
          }}
          defaultExpanded={tab === 'start' && key === 'gettingStarted'}
          onExpand={() => scrollToSection(key)}
          title={t(`${tab}.${key}.title` as Parameters<typeof t>[0])}
        >
          <div className="text-sm sm:text-base text-white/90 leading-relaxed">
            {t.rich(
              `${tab}.${key}.content` as Parameters<typeof t>[0],
              GUIDE_RICH_TEXT_COMPONENTS,
            )}
          </div>
        </CollapsibleSection>
      ))}
    </div>
  );

  return (
    <FramedModal
      isOpen={showModal}
      onClose={() => setShowModal(false)}
      title={t('title')}
      tabs={{
        items: tabs,
        value: activeTab,
        onChange: setActiveTab,
        placement: 'stack',
      }}
      renderPanel={renderTab}
      withBlur
      widthClassName="2cols:!w-[min(100%,760px)] 2cols:!max-w-[760px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[680px] 2cols:!min-h-[420px]"
    />
  );
};

export default GuideModal;
