import { type RefObject, useEffect } from 'react';

import { findSetting } from './model/settingPath';
import { CATEGORIES } from './model/settingsModel';

import { useSettingsModalStore } from '@/state/settingsModalStore';

/**
 * Opens the group of the setting a link asked for (`openSetting`), scrolls to
 * its row, moves focus there and rings it for a moment
 * (`.dp-set-row[data-found]`). A setting under one that's off isn't there:
 * the one over it is shown instead, or the one it needs (`needs`).
 */
export function useSettingJump(
  rootRef: RefObject<HTMLElement | null>,
  openCategory: (id: string) => void,
) {
  const target = useSettingsModalStore((state) => state.target);

  useEffect(() => {
    if (!target) return undefined;

    const found = findSetting(CATEGORIES, target);

    if (found) openCategory(found.category);

    // After the group is on the page and the panel's own scroll reset.
    const frame = requestAnimationFrame(() => {
      const row = [...(found?.path ?? [])]
        .reverse()
        .concat(found?.needs ?? [])
        .map((id) =>
          rootRef.current?.querySelector<HTMLElement>(`[data-setting="${id}"]`),
        )
        .find(Boolean);

      useSettingsModalStore.getState().clearTarget();
      if (!row) return;

      row.scrollIntoView({ block: 'center' });
      row.tabIndex = -1;
      row.focus({ preventScroll: true });
      row.dataset.found = '';
      row.addEventListener('animationend', () => delete row.dataset.found, {
        once: true,
      });
    });

    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, rootRef]);
}
