import { useTranslations } from 'next-intl';
import React from 'react';

import { ItemNode } from './ItemRenderer';
import { Category, SettingsEnv } from './model/types';

interface CategoryPaneProps {
  category: Category;
  env: SettingsEnv;
}

/** One group's settings. The navigation names it, so it has no heading. */
export const CategoryPane: React.FC<CategoryPaneProps> = ({
  category,
  env,
}) => {
  const t = useTranslations();

  return (
    <>
      {category.header && (
        <div className="dp-set-header">{category.header()}</div>
      )}
      {category.sections.map((section) => {
        const items = section.items.filter(
          (item) => !item.when || item.when(env),
        );

        return (
          <section
            key={section.id}
            data-section={section.id}
            className="dp-set-section"
          >
            {section.titleKey && <h3>{t(section.titleKey)}</h3>}
            {items.map((item) => (
              <ItemNode key={item.id} item={item} env={env} />
            ))}
          </section>
        );
      })}
    </>
  );
};
