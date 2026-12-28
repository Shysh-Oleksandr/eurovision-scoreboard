import type { Category, SettingsItem } from './types';

const pathIn = (items: SettingsItem[], id: string): string[] | null => {
  for (const item of items) {
    if (item.id === id) return [id];

    const below = item.children && pathIn(item.children, id);

    if (below) return [item.id, ...below];
  }

  return null;
};

/** The ids from a category's row down to the setting; empty when unknown. */
export const findSettingPath = (
  categories: Category[],
  id: string,
): string[] => {
  for (const category of categories) {
    const path = pathIn(category.items, id);

    if (path) return path;
  }

  return [];
};
