'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { CategoryPane } from './general/CategoryPane';
import { CATEGORIES } from './general/model/settingsModel';
import { SearchResults } from './general/SearchResults';
import { SettingsSearchBar } from './general/SettingsSearchBar';
import { SidebarNav } from './general/SidebarNav';
import { SubTabStrip } from './general/SubTabStrip';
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
import { customThemeHasSimulationBackground } from '@/theme/customThemeHasAudio';

const DEFAULT_CATEGORY_ID = CATEGORIES[0].id;

export const GeneralSettings: React.FC = () => {
  const lastOpenedGeneralSettingsCategory = useGeneralStore(
    (state) => state.settings.lastOpenedGeneralSettingsCategory,
  );
  const setSettings = useGeneralStore((state) => state.setSettings);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useSettingJump(rootRef);

  // Search can temporarily highlight a matching category without persisting it.
  const [searchHighlight, setSearchHighlight] = useState<string | null>(null);
  const isMobile = useMediaQuery('(max-width: 720px)');

  const customTheme = useGeneralStore((s) => s.customTheme);
  const hasFinePointer = useHasFinePointer();
  const env = useMemo(
    () => ({
      // The apps are full-screen already, and WKWebView has no Fullscreen API.
      fullscreenEnabled:
        !IS_NATIVE_APP &&
        typeof document !== 'undefined' &&
        document.fullscreenEnabled,
      hasSimBg: customThemeHasSimulationBackground(customTheme),
      isNativeApp: IS_NATIVE_APP,
      hasFinePointer,
      displaySizeSupported: isDisplaySizeSupported(),
    }),
    [customTheme, hasFinePointer],
  );

  // Categories this device has (Keyboard shortcuts: website, mouse only).
  const categories = useMemo(
    () => CATEGORIES.filter((category) => !category.when || category.when(env)),
    [env],
  );
  const categoryIds = useMemo(
    () => new Set(categories.map((category) => category.id)),
    [categories],
  );
  const resolveCategory = (id: string | undefined): string =>
    id && categoryIds.has(id) ? id : DEFAULT_CATEGORY_ID;

  const search = useSettingsSearch(categories, query, env);
  const persistedCategory = resolveCategory(lastOpenedGeneralSettingsCategory);
  const activeCategory = searchHighlight ?? persistedCategory;

  const persistCategory = (id: string) => {
    setSearchHighlight(null);

    if (!categoryIds.has(id) || id === lastOpenedGeneralSettingsCategory) {
      return;
    }

    setSettings({
      lastOpenedGeneralSettingsCategory: id as GeneralSettingsCategoryId,
    });
  };

  // In search mode, keep the highlighted category following the first match.
  useEffect(() => {
    if (!search.active) {
      setSearchHighlight(null);

      return;
    }

    if (
      search.groups.length > 0 &&
      !search.groups.some((group) => group.category.id === activeCategory)
    ) {
      setSearchHighlight(search.groups[0].category.id);
    }
  }, [search, activeCategory]);

  const activeCat =
    categories.find((category) => category.id === activeCategory) ??
    categories[0];

  const selectAndClear = (id: string) => {
    persistCategory(id);
    setQuery('');
  };

  return (
    <div ref={rootRef} className="flex flex-col gap-1 text-white">
      <SettingsSearchBar value={query} onChange={setQuery} />

      {search.active ? (
        isMobile ? (
          <SearchResults groups={search.groups} query={query} />
        ) : (
          <div className="grid grid-cols-[200px_1fr] items-start gap-[18px]">
            <SidebarNav
              categories={search.groups.map((group) => group.category)}
              counts={search.counts}
              activeId={activeCategory}
              onSelect={selectAndClear}
            />
            <SearchResults groups={search.groups} query={query} />
          </div>
        )
      ) : isMobile ? (
        <>
          <SubTabStrip
            categories={categories}
            activeId={activeCategory}
            onSelect={persistCategory}
          />
          <CategoryPane key={activeCat.id} category={activeCat} env={env} />
        </>
      ) : (
        <div className="grid grid-cols-[200px_1fr] items-start gap-[18px]">
          <SidebarNav
            categories={categories}
            activeId={activeCategory}
            onSelect={persistCategory}
          />
          <CategoryPane key={activeCat.id} category={activeCat} env={env} />
        </div>
      )}
    </div>
  );
};
