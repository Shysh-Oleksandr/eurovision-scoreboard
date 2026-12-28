import { type RefObject, useEffect } from 'react';

import { findSettingPath } from './model/settingPath';
import { CATEGORIES } from './model/settingsModel';

import { useSettingsModalStore } from '@/state/settingsModalStore';

/**
 * Scrolls General to the setting `openAt` asked for, moves focus to its row
 * and rings it for a moment (`.dp-set-row[data-found]`). A setting under a
 * switch that's off isn't there: its switch is shown instead.
 */
export function useSettingJump(rootRef: RefObject<HTMLElement | null>) {
  const target = useSettingsModalStore((state) => state.target);

  useEffect(() => {
    if (!target) return;

    // After the panel's own scroll reset and the pane for this width.
    const frame = requestAnimationFrame(() => {
      const row = findSettingPath(CATEGORIES, target)
        .reverse()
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
  }, [target, rootRef]);
}
