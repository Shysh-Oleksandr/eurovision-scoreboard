import { useMemo } from 'react';

import type {
  BackgroundSlot,
  DraftMedia,
  ThemeDraft,
  ThemeOptionKey,
  ThemeOptions,
} from '../draft/model';
import type { EditOptions } from '../draft/store';
import { useThemeDraftActions } from '../draft/ThemeDraftProvider';

/** The edits the sections make, each one undo step unless a gesture. */
export const useDraftEdits = () => {
  const { edit, endGesture } = useThemeDraftActions();

  return useMemo(
    () => ({
      edit,
      endGesture,
      set: <K extends keyof ThemeDraft>(
        key: K,
        value: ThemeDraft[K],
        options?: EditOptions,
      ) =>
        edit(
          (d) => (Object.is(d[key], value) ? d : { ...d, [key]: value }),
          options,
        ),
      setOption: <K extends ThemeOptionKey>(key: K, value: ThemeOptions[K]) =>
        edit((d) =>
          d.options[key] === value
            ? d
            : { ...d, options: { ...d.options, [key]: value } },
        ),
      /** Several options as one step: one choice that stands for them all. */
      setOptions: (options: Partial<ThemeOptions>) =>
        edit((d) => {
          const keys = Object.keys(options) as ThemeOptionKey[];

          return keys.every((key) => d.options[key] === options[key])
            ? d
            : { ...d, options: { ...d.options, ...options } };
        }),
      /** Replaces what the slot has; nothing given empties it. */
      setBackground: (
        slot: BackgroundSlot,
        media: Partial<DraftMedia> = {},
        options?: EditOptions,
      ) =>
        edit(
          (d) => ({
            ...d,
            backgrounds: {
              ...d.backgrounds,
              [slot]: { url: '', file: null, ...media },
            },
          }),
          options,
        ),
    }),
    [edit, endGesture],
  );
};
