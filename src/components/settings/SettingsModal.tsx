'use client';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';

import dynamic from 'next/dynamic';

import FramedModal from '../common/Modal/FramedModal';

import { GeneralSettings } from './GeneralSettings';
import { useGlobalOddsController } from './useGlobalOddsController';

import { useEffectOnce } from '@/hooks/useEffectOnce';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { BaseCountry } from '@/models';
import { SettingsModalTab, useGeneralStore } from '@/state/generalStore';
import { useSettingsModalStore } from '@/state/settingsModalStore';

const TabLoader = () => (
  <div className="text-center py-6">
    <span className="loader" />
  </div>
);

const OddsSettings = dynamic(() => import('./OddsSettings'), {
  ssr: false,
  loading: TabLoader,
});

const RelationsSettings = dynamic(() => import('./RelationsSettings'), {
  ssr: false,
  loading: TabLoader,
});

enum SettingsTab {
  GENERAL = 'General',
  ODDS = 'Odds',
  RELATIONS = 'Relations',
}

const SETTINGS_TABS = Object.values(SettingsTab);

const resolveSettingsTab = (tab: string | undefined): SettingsTab =>
  tab && (SETTINGS_TABS as string[]).includes(tab)
    ? (tab as SettingsTab)
    : SettingsTab.GENERAL;

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  participatingCountries: BaseCountry[];
  onLoaded: () => void;
}

/**
 * Settings: General, Odds and Relations as the modal frame's tabs. Each tab scrolls on its own, mounts on its first
 * visit and then stays (the last one is remembered). The whole modal stays
 * after the first open (`keepMounted`): reopened, the search, the tab and
 * each tab's scroll are as they were, unless a shortcut opens a category.
 */
const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  participatingCountries,
  onLoaded,
}) => {
  const t = useTranslations();
  const lastOpenedSettingsTab = useGeneralStore(
    (state) => state.settings.lastOpenedSettingsTab,
  );
  const setSettings = useGeneralStore((state) => state.setSettings);
  const activeTab = resolveSettingsTab(lastOpenedSettingsTab);

  const setActiveTab = (tab: SettingsTab) => {
    setSettings({ lastOpenedSettingsTab: tab as SettingsModalTab });
  };

  const jumps = useSettingsModalStore((state) => state.jumps);

  // Small screens: General's search waits behind a button in the header.
  const isSmall = useMediaQuery('(max-width: 720px)');
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const oddsController = useGlobalOddsController();

  const tabs = useMemo(
    () => [
      { value: SettingsTab.GENERAL, label: t('settings.general.general') },
      { value: SettingsTab.ODDS, label: t('settings.general.odds') },
      { value: SettingsTab.RELATIONS, label: t('settings.general.relations') },
    ],
    [t],
  );

  useEffectOnce(onLoaded);

  const renderTab = (tab: SettingsTab) => {
    switch (tab) {
      case SettingsTab.ODDS:
        return (
          <div className="px-3.5 pb-5 2cols:px-5">
            <OddsSettings
              controller={oddsController}
              countries={participatingCountries}
            />
          </div>
        );
      case SettingsTab.RELATIONS:
        return (
          <div className="px-2">
            <div className="py-4 px-2">
              <RelationsSettings />
            </div>
          </div>
        );
      default:
        return (
          // A shortcut's jump to a category starts afresh (no old search).
          <GeneralSettings
            key={jumps}
            searchOpen={searchOpen}
            onSearchClose={closeSearch}
          />
        );
    }
  };

  return (
    <FramedModal
      isOpen={isOpen}
      onClose={onClose}
      keepMounted
      title={t('common.settings')}
      headerEnd={
        isSmall &&
        activeTab === SettingsTab.GENERAL &&
        !searchOpen && (
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={t('settings.search.placeholder')}
            className="grid size-11 flex-none place-items-center rounded-xl text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white"
          >
            <Search className="size-[21px]" aria-hidden="true" />
          </button>
        )
      }
      tabs={{
        items: tabs,
        value: activeTab,
        onChange: setActiveTab,
        placement: 'bar',
      }}
      widthClassName="2cols:!w-[min(100%,940px)] 2cols:!max-w-[940px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[740px] 2cols:!min-h-[440px]"
      // General's list scrolls beside its groups.
      panelScrolls={(tab) => tab !== SettingsTab.GENERAL}
      panelClassName=""
      panelResetKey={(tab) => (tab === SettingsTab.GENERAL ? jumps : undefined)}
      renderPanel={renderTab}
    />
  );
};

export default SettingsModal;
