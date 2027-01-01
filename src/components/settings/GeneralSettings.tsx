'use client';
import React, { useCallback, useMemo, useRef, useState } from 'react';

import { CategoryPane } from './general/CategoryPane';
import { CATEGORIES } from './general/model/settingsModel';
import { SearchResults } from './general/SearchResults';
import { SideNav, TopNav } from './general/SettingsNav';
import { SettingsSearch } from './general/SettingsSearch';
import { useSectionInView } from './general/useSectionInView';
import { useSettingJump } from './general/useSettingJump';
import { useSettingsSearch } from './general/useSettingsSearch';

import { useHasFinePointer } from '@/hooks/useHasFinePointer';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { isDisplaySizeSupported } from '@/native/displaySize';
import { IS_NATIVE_APP } from '@/native/platform';
import {
  GeneralSettingsCategoryId,
  useGeneralStore,
} from '@/state/generalStore';
import { useThemeSoundState } from '@/theme/sound/source';

interface GeneralSettingsProps {
  /** Small screens: the search field is open (its button is in the header). */
  searchOpen: boolean;
  onSearchClose: () => void;
}

/**
 * The General tab: the groups beside one group's settings, which scroll on
 * their own; on small screens the groups are a row over them. A search
 * replaces the settings with what it found.
 */
export const GeneralSettings: React.FC<GeneralSettingsProps> = ({
  searchOpen,
  onSearchClose,
}) => {
  const lastOpened = useGeneralStore(
    (state) => state.settings.lastOpenedGeneralSettingsCategory,
  );
  const setSettings = useGeneralStore((state) => state.setSettings);
  const [query, setQuery] = useState('');
  const paneRef = useRef<HTMLDivElement>(null);
  const isSmall = useMediaQuery('(max-width: 720px)');

  const { hasMusic } = useThemeSoundState();
  const hasFinePointer = useHasFinePointer();
  const env = useMemo(
    () => ({
      hasThemeMusic: hasMusic,
      isNativeApp: IS_NATIVE_APP,
      hasFinePointer,
      displaySizeSupported: isDisplaySizeSupported(),
    }),
    [hasMusic, hasFinePointer],
  );

  const categories = useMemo(
    () => CATEGORIES.filter((category) => !category.when || category.when(env)),
    [env],
  );
  // One this device doesn't have, or an older version's: the first.
  const category =
    categories.find(({ id }) => id === lastOpened) ?? categories[0];
  const search = useSettingsSearch(categories, query, env);

  const open = useCallback(
    (id: string) => {
      setQuery('');
      onSearchClose();
      setSettings({
        lastOpenedGeneralSettingsCategory: id as GeneralSettingsCategoryId,
      });
    },
    [onSearchClose, setSettings],
  );

  useSettingJump(paneRef, open);

  const shown = search.active ? null : category.id;
  const { section, goTo } = useSectionInView(paneRef, shown);

  return (
    <div className="dp-set">
      {isSmall ? (
        searchOpen || query ? (
          <SettingsSearch
            value={query}
            onChange={setQuery}
            onClose={onSearchClose}
            autoFocus
            className="mx-3 my-2 flex-none"
          />
        ) : (
          <TopNav categories={categories} activeId={shown} onSelect={open} />
        )
      ) : (
        <div className="dp-set-side narrow-scrollbar">
          <SettingsSearch value={query} onChange={setQuery} className="mb-3" />
          <SideNav
            categories={categories}
            activeId={shown}
            onSelect={open}
            activeSection={section}
            onSection={goTo}
            counts={search.active ? search.counts : undefined}
          />
        </div>
      )}
      <div
        // Another group starts at its top.
        key={shown ?? 'search'}
        ref={paneRef}
        className="dp-set-pane narrow-scrollbar"
      >
        {search.active ? (
          <SearchResults result={search} query={query} />
        ) : (
          <CategoryPane category={category} env={env} />
        )}
      </div>
    </div>
  );
};
