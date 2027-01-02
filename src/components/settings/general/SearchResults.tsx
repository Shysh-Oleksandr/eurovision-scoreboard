import { useTranslations } from 'next-intl';
import React from 'react';

import { hasActiveChildren, ItemControl } from './ItemRenderer';
import { SettingsRow } from './rows/SettingsRow';
import { SearchMatch, SearchResult } from './useSettingsSearch';

import Button from '@/components/common/Button';
import { useGeneralStore } from '@/state/generalStore';
import { useSettingsModalStore } from '@/state/settingsModalStore';

const ResultRow: React.FC<{ match: SearchMatch; query: string }> = ({
  match: { item, parent },
  query,
}) => {
  const t = useTranslations();
  const parentWorks = useGeneralStore(
    (s) => !parent || hasActiveChildren(parent, s.settings),
  );
  const isNeedMet = useGeneralStore(
    (s) => item.needs?.isMet(s.settings) ?? true,
  );
  let context = parent?.labelKey
    ? t(parentWorks ? 'settings.search.partOf' : 'settings.search.partOfOff', {
        setting: t(parent.labelKey),
      })
    : undefined;

  if (item.needs && !isNeedMet) {
    context = t('settings.search.onlyWith', {
      option: t(item.needs.optionKey),
      setting: t(item.needs.labelKey),
    });
  }

  return (
    <div className="dp-set-row">
      <ItemControl item={item} query={query} context={context} />
    </div>
  );
};

interface SearchResultsProps {
  result: SearchResult;
  query: string;
}

/** What a search found, by group; then what's in Odds and Relations. */
export const SearchResults: React.FC<SearchResultsProps> = ({
  result: { groups, elsewhere },
  query,
}) => {
  const t = useTranslations();
  const setSettings = useGeneralStore((s) => s.setSettings);

  if (groups.length === 0 && elsewhere.length === 0) {
    return (
      <p className="py-16 text-center text-[14px] font-semibold text-white/75">
        {t('settings.search.nothing', { query })}
      </p>
    );
  }

  return (
    <>
      {groups.map(({ category, matches }) => (
        <section key={category.id} className="dp-set-section" data-results="">
          <h3>{t(category.titleKey)}</h3>
          {matches.map((match) => (
            <ResultRow key={match.item.id} match={match} query={query} />
          ))}
        </section>
      ))}
      {elsewhere.map(({ tab, entries }) => (
        <section key={tab} className="dp-set-section" data-results="">
          <h3>
            {t(
              tab === 'Odds'
                ? 'settings.general.odds'
                : 'settings.general.relations',
            )}
          </h3>
          {entries.map((entry) => (
            <div key={entry.labelKey} className="dp-set-row">
              <SettingsRow
                label={t(entry.labelKey)}
                hint={t(entry.hintKey)}
                query={query}
                keepBeside
              >
                <Button
                  size="sm"
                  onClick={() => {
                    useSettingsModalStore
                      .getState()
                      .setWantsBlocs(entry.id === 'blocs');
                    setSettings({ lastOpenedSettingsTab: tab });
                  }}
                >
                  {t('settings.search.open')}
                </Button>
              </SettingsRow>
            </div>
          ))}
        </section>
      ))}
    </>
  );
};
