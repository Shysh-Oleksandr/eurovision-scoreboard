import type { Category, SettingsItem } from './types';

/** The setting that has to be on something for this one to be there. */
const needOf = (items: SettingsItem[], id: string): string | undefined => {
  for (const item of items) {
    const need =
      item.id === id ? item.needs?.id : needOf(item.children ?? [], id);

    if (need) return need;
  }

  return undefined;
};

const pathIn = (items: SettingsItem[], id: string): string[] | null => {
  for (const item of items) {
    if (item.id === id || item.aliases?.includes(id)) return [item.id];

    const below = item.children && pathIn(item.children, id);

    if (below) return [item.id, ...below];
  }

  return null;
};

/**
 * Where a setting is: its group, and the ids from the group's row down to
 * it. An id that was merged into another setting leads there.
 */
export const findSetting = (
  categories: Category[],
  id: string,
): { category: string; path: string[]; needs?: string } | null => {
  for (const category of categories) {
    for (const section of category.sections) {
      const path = pathIn(section.items, id);

      if (path) {
        const needs = needOf(section.items, path[0]);

        return { category: category.id, path, ...(needs && { needs }) };
      }
    }
  }

  return null;
};
