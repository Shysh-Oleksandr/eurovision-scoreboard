import { ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { RichText, RichTextComponents } from '../common/RichText';

import { getDateLabel, UpdateItem, UpdateSetting } from './types';
import { isNewSince } from './updateKey';

interface UpdateListProps {
  items: UpdateItem[];
  /** Show the newest few, with a button for the rest. */
  compact?: boolean;
  initialCount?: number;
  loadMoreCount?: number;
  /** The newest entry at the last visit: later ones are marked New. */
  seenBefore?: string | null;
  /** The links to a setting; without it there are none. */
  onOpenSetting?: (setting: UpdateSetting) => void;
}

/** Older entries' lists, drawn like "Also new". */
const OLD_ENTRY_COMPONENTS: RichTextComponents = {
  list: (chunks) => <ul className="dp-up-list">{chunks}</ul>,
  item: (chunks) => <li>{chunks}</li>,
  strong: (chunks) => <strong className="font-bold">{chunks}</strong>,
};

/**
 * What's new and Upcoming: an entry per date, the date beside it (above it
 * when narrow) and in view for as long as the entry is. An entry's main
 * changes have a name and a sentence or two; the rest are lines under "Also
 * new". Written with the `write-updates-entry` skill, in English only.
 */
const UpdateList = ({
  items,
  compact = false,
  initialCount = 5,
  loadMoreCount = 5,
  seenBefore = null,
  onOpenSetting,
}: UpdateListProps) => {
  const locale = useLocale();
  const t = useTranslations('feedbackInfo');
  const tCommon = useTranslations('common');
  const [displayCount, setDisplayCount] = useState(
    compact ? initialCount : items.length,
  );

  const settingLink = (
    setting: UpdateSetting | undefined,
    label: string,
    about: string,
  ) =>
    setting &&
    onOpenSetting && (
      <button
        type="button"
        className="dp-up-link"
        aria-label={`${label}: ${about}`}
        onClick={() => onOpenSetting(setting)}
      >
        <span>{label}</span>
        <ChevronRight aria-hidden="true" />
      </button>
    );

  return (
    <div className="dp-up">
      {items.slice(0, displayCount).map((item) => (
        <article
          // Two entries can share a date.
          key={`${item.date}-${item.title ?? item.features?.[0].title}`}
          className="dp-up-entry"
        >
          <div className="dp-up-when">
            <span>{getDateLabel(item, locale)}</span>
            {isNewSince(item, seenBefore) && <em>{t('new')}</em>}
          </div>
          <div className="dp-up-what">
            {item.features?.map((feature) => (
              <div key={feature.title} className="dp-up-feature">
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
                {settingLink(
                  feature.setting,
                  t('changeInSettings'),
                  feature.title,
                )}
              </div>
            ))}
            {item.also && (
              <div className="dp-up-also">
                {item.features && <h3>{t('alsoNew')}</h3>}
                <ul className="dp-up-list">
                  {item.also.map((line) => (
                    <li key={line.text}>
                      <span>{line.text}</span>
                      {settingLink(
                        line.setting,
                        tCommon('settings'),
                        line.text,
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {item.title && (
              <RichText
                content={item.title}
                className="dp-up-text"
                components={OLD_ENTRY_COMPONENTS}
              />
            )}
          </div>
        </article>
      ))}

      {displayCount < items.length && (
        <button
          type="button"
          onClick={() => setDisplayCount((count) => count + loadMoreCount)}
          className="dp-up-more"
        >
          {t('showOlder')}
        </button>
      )}
    </div>
  );
};

export default UpdateList;
