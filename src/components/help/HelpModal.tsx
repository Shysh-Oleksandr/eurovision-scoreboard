'use client';
import { ChevronRight, Cog, MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import type { HelpAnswer } from './answers';
import { type HelpAction, useHelpActions } from './useHelpActions';
import { useAnswerNames, useHelpSearch } from './useHelpSearch';

import Button from '@/components/common/Button';
import { CollapsibleSection } from '@/components/common/CollapsibleSection';
import FramedModal from '@/components/common/Modal/FramedModal';
import { CONTACT_EMAIL } from '@/components/feedbackInfo/contact';
import { CATEGORIES } from '@/components/settings/general/model/settingsModel';
import { useSettingsEnv } from '@/components/settings/general/useSettingsEnv';
import {
  hasEveryWord,
  useSettingsSearch,
} from '@/components/settings/general/useSettingsSearch';
import LibrarySearchField from '@/components/setup/widgets-section/library/LibrarySearchField';
import { useHasFinePointer } from '@/hooks/useHasFinePointer';
import { useScrollMemory } from '@/hooks/useScrollMemory';
import { useHelpStore } from '@/state/helpStore';
import { useSettingsModalStore } from '@/state/settingsModalStore';

type Run = (action: () => void) => void;

interface AnswerProps {
  answer: HelpAnswer;
  actions: HelpAction[];
  run: Run;
}

const Answer: React.FC<AnswerProps> = ({ answer, actions, run }) => {
  const t = useTranslations();
  const names = useAnswerNames()(answer);

  // A button without a name is drawn as it looks; a reader hears its name.
  const icon = (Icon: typeof Cog, label: string) => (
    <span className="dp-help-icon" role="img" aria-label={label}>
      <Icon aria-hidden="true" />
    </span>
  );

  return (
    <>
      <p className="dp-help-text">
        {t.rich(`help.answers.${answer.id}.text`, {
          ...names,
          b: (chunks) => <b>{chunks}</b>,
          more: () => icon(MoreHorizontal, t('simulation.view.moreActions')),
          gear: () => icon(Cog, t('simulation.view.presentationOptions')),
        })}
      </p>
      {actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.map((action) => (
            <Button
              key={action.label}
              className="!h-[44px] 2cols:!h-[40px]"
              onClick={() => run(action.run)}
            >
              {action.label}
            </Button>
          ))}
        </div>
      )}
    </>
  );
};

interface SettingLink {
  id: string;
  label: string;
  hint?: string;
  open: () => void;
}

/** The settings a search finds, each a way to its place in Settings. */
const useSettingLinks = (query: string): SettingLink[] => {
  const t = useTranslations();
  const env = useSettingsEnv();
  const categories = useMemo(
    () => CATEGORIES.filter((category) => !category.when || category.when(env)),
    [env],
  );
  const { groups, elsewhere } = useSettingsSearch(categories, query, env);
  const { openSetting, openTab } = useSettingsModalStore.getState();

  return [
    ...groups.flatMap(({ category, matches }) =>
      matches.flatMap(({ item, parent }) => {
        const open = () => openSetting(item.id);

        const hintKey = item.descKey ?? parent?.labelKey;

        if (item.labelKey) {
          return [
            {
              id: item.id,
              label: t(item.labelKey),
              // Two are called Speed: whose is it?
              hint: hintKey && t(hintKey),
              open,
            },
          ];
        }
        if (item.kind !== 'custom' || !item.searchTextKeys[0]) return [];

        // A block of several (the points, the keys): the part that was found.
        const key =
          item.searchTextKeys.find((k) => hasEveryWord(t(k), query)) ??
          item.searchTextKeys[0];

        return [
          { id: item.id, label: t(key), hint: t(category.titleKey), open },
        ];
      }),
    ),
    ...elsewhere.flatMap(({ tab, entries }) =>
      entries.map(({ labelKey, hintKey }) => ({
        id: labelKey,
        label: t(labelKey),
        hint: t(hintKey),
        open: () => openTab(tab),
      })),
    ),
  ];
};

/** Its setting first, then what `useHelpActions` has for it. */
const useActionsOf = () => {
  const t = useTranslations('help');
  const actions = useHelpActions();

  return ({ id, setting }: HelpAnswer): HelpAction[] => [
    ...(setting
      ? [
          {
            label: t('inSettings'),
            run: () => useSettingsModalStore.getState().openSetting(setting),
          },
        ]
      : []),
    ...(actions[id] ?? []),
  ];
};

const HelpContent: React.FC = () => {
  const t = useTranslations();
  const [query, setQuery] = useState('');
  const settings = useSettingLinks(query);
  const groups = useHelpSearch(query, settings.length === 0);
  const actionsOf = useActionsOf();
  const searchRef = useRef<HTMLDivElement>(null);
  const hasFinePointer = useHasFinePointer();
  const scrollRef = useScrollMemory(true, query);

  // Ready to type in, where that doesn't bring a keyboard up.
  useEffect(() => {
    if (!hasFinePointer) return;
    searchRef.current?.querySelector('input')?.focus({ preventScroll: true });
  }, [hasFinePointer]);

  const run: Run = (action) => {
    // First: what opens next may come up under this window.
    useHelpStore.getState().close();
    action();
  };

  const found = groups.reduce((sum, group) => sum + group.answers.length, 0);
  const isOnlyOne = query.trim() !== '' && found === 1;

  return (
    <>
      <div
        ref={searchRef}
        className="flex flex-none px-4 pb-3 pt-3.5 2cols:px-[22px]"
      >
        <LibrarySearchField
          value={query}
          onChange={setQuery}
          placeholder={t('help.search')}
        />
      </div>
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain narrow-scrollbar"
      >
        <div className="dp-help px-4 pb-6 2cols:px-[22px]">
          {groups.map((group) => (
            <section key={group.id} className="dp-help-group">
              <h3>{t(`help.groups.${group.id}`)}</h3>
              <div className="min-w-0">
                {group.answers.map((answer) => (
                  <CollapsibleSection
                    // The only one found is open; its key starts it afresh.
                    key={`${answer.id}${isOnlyOne ? ':only' : ''}`}
                    title={t(`help.answers.${answer.id}.title`)}
                    defaultExpanded={isOnlyOne}
                  >
                    <Answer
                      answer={answer}
                      actions={actionsOf(answer)}
                      run={run}
                    />
                  </CollapsibleSection>
                ))}
              </div>
            </section>
          ))}

          {settings.length > 0 && (
            <section className="dp-help-group">
              <h3>{t('common.settings')}</h3>
              <ul className="min-w-0">
                {settings.map((setting) => (
                  <li key={setting.id}>
                    <button
                      type="button"
                      className="dp-help-setting"
                      onClick={() => run(setting.open)}
                    >
                      <span className="min-w-0 flex-1">
                        <b>{setting.label}</b>
                        {setting.hint && <span>{setting.hint}</span>}
                      </span>
                      <ChevronRight aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {found + settings.length === 0 && (
            <p className="pb-8 pt-10 text-center text-[15px] font-semibold text-white/80">
              {t('help.nothing', { query: query.trim() })}
            </p>
          )}

          <p className="dp-help-contact">
            {t.rich('help.contact', {
              email: () => (
                <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
              ),
            })}
          </p>
        </div>
      </div>
      <p className="sr-only" role="status">
        {query.trim() && t('help.found', { count: found + settings.length })}
      </p>
    </>
  );
};

/**
 * Help (docs/help.md): short answers with buttons that open the thing, and a
 * search that also finds settings. It stays after the first open, so coming
 * back from what a button opened finds the same answer.
 */
const HelpModal: React.FC<{ isOpen: boolean }> = ({ isOpen }) => {
  const t = useTranslations('help');

  return (
    <FramedModal
      isOpen={isOpen}
      onClose={() => useHelpStore.getState().close()}
      title={t('title')}
      bodyScrolls={false}
      withBlur
      keepMounted
      widthClassName="2cols:!w-[min(100%,780px)] 2cols:!max-w-[780px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[700px] 2cols:!min-h-[420px]"
    >
      <HelpContent />
    </FramedModal>
  );
};

export default HelpModal;
