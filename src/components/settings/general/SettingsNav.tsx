import { useTranslations } from 'next-intl';
import React, { useEffect, useRef } from 'react';

import { Category } from './model/types';

import { playHaptic } from '@/native/haptics';

interface SettingsNavProps {
  categories: Category[];
  activeId: string | null;
  onSelect: (id: string) => void;
}

interface SideNavProps extends SettingsNavProps {
  /** The part of the open group that's in view. */
  activeSection: string | null;
  onSection: (id: string) => void;
  /** While searching: how many settings each group has. */
  counts?: Record<string, number>;
}

/** Beside the settings: the groups, and the open one's parts under it. */
export const SideNav: React.FC<SideNavProps> = ({
  categories,
  activeId,
  onSelect,
  activeSection,
  onSection,
  counts,
}) => {
  const t = useTranslations();

  return (
    <nav aria-label={t('common.settings')} className="flex flex-col gap-0.5">
      {categories.map((category) => {
        const Icon = category.icon;
        const isActive = category.id === activeId;
        const parts = category.sections.filter((s) => s.titleKey);

        return (
          <React.Fragment key={category.id}>
            <button
              type="button"
              aria-current={isActive || undefined}
              disabled={counts && !counts[category.id]}
              onClick={() => onSelect(category.id)}
              className="dp-set-nav"
            >
              <Icon size={18} className="flex-none" />
              <span className="min-w-0 flex-1">{t(category.titleKey)}</span>
              {counts && counts[category.id] > 0 && (
                <span className="dp-set-count">{counts[category.id]}</span>
              )}
            </button>
            {isActive && parts.length > 1 && (
              <div className="dp-set-parts">
                {parts.map((part) => (
                  <button
                    key={part.id}
                    type="button"
                    aria-current={part.id === activeSection || undefined}
                    onClick={() => onSection(part.id)}
                  >
                    {t(part.titleKey!)}
                  </button>
                ))}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

/** Phones: the groups in a row over the settings, the open one in view. */
export const TopNav: React.FC<SettingsNavProps> = ({
  categories,
  activeId,
  onSelect,
}) => {
  const t = useTranslations();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = ref.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current]');

    if (!nav || !active) return;
    // Not `scrollIntoView`: it would move the modal too.
    nav.scrollLeft =
      active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }, [activeId]);

  return (
    <nav ref={ref} aria-label={t('common.settings')} className="dp-set-top">
      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          aria-current={category.id === activeId || undefined}
          onClick={() => {
            if (category.id !== activeId) playHaptic({ id: 'selection' });
            onSelect(category.id);
          }}
        >
          {t(category.titleKey)}
        </button>
      ))}
    </nav>
  );
};
