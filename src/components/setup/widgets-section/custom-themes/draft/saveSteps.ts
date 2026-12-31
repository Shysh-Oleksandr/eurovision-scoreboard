import { uploadedDelaysPatch } from '../sounds/soundSlots';

import type { BackgroundSlot, ThemeDraft } from './model';
import { themePayload } from './payload';

import type { CreateThemeInput, UpdateThemeInput } from '@/api/themes';
import {
  THEME_SOUND_EVENTS,
  type ThemeSoundEventId,
} from '@/theme/themeSoundEvents';
import type { CustomTheme } from '@/types/customTheme';

/*
 * A save is a list of steps: the theme, then each picked file. What's done
 * is remembered, so saving again after a failed upload goes on with the same
 * theme instead of making a second one.
 */

export interface SaveApi {
  create: (input: CreateThemeInput) => Promise<CustomTheme>;
  update: (input: UpdateThemeInput & { id: string }) => Promise<CustomTheme>;
  uploadBackground: (
    slot: BackgroundSlot,
    id: string,
    file: File,
  ) => Promise<CustomTheme>;
  uploadSound: (
    moment: ThemeSoundEventId,
    id: string,
    file: File,
  ) => Promise<CustomTheme>;
}

export type SaveStep =
  | { kind: 'theme' }
  | { kind: BackgroundSlot }
  | { kind: 'sound'; moment: ThemeSoundEventId };

export interface SaveProgress {
  /** The theme on the server: the one opened, or created by this editor. */
  theme: CustomTheme | null;
  /** The draft the server has, but for files still to go up. */
  sent: ThemeDraft | null;
  /** Files that are up, by where they belong. */
  uploaded: ReadonlyMap<string, File>;
}

/** Why a save stopped; the progress so far is what to go on with. */
export class SaveStepError extends Error {
  constructor(
    readonly step: SaveStep,
    readonly progress: SaveProgress,
    readonly reason: unknown,
  ) {
    super(`Saving a theme stopped at: ${step.kind}`);
  }
}

export const startSave = (theme: CustomTheme | null): SaveProgress => ({
  theme,
  sent: null,
  uploaded: new Map(),
});

const BACKGROUND_SLOTS: BackgroundSlot[] = ['image', 'portrait', 'video'];

const soundKey = (moment: ThemeSoundEventId) => `sound:${moment}`;

/** The update for a theme some of whose files are already up. */
const updateFor = (
  draft: ThemeDraft,
  theme: CustomTheme,
  uploaded: SaveProgress['uploaded'],
): UpdateThemeInput => {
  const payload = themePayload(draft, theme);
  const { file } = draft.backgrounds.image;

  // A picked image is sent as no link; one that is up has to stay.
  if (file && uploaded.get('image') === file) delete payload.backgroundImageUrl;

  return payload;
};

/**
 * Saves the draft from where `progress` stands. Throws a `SaveStepError`
 * at the first step that fails.
 */
export const saveDraft = async (
  draft: ThemeDraft,
  progress: SaveProgress,
  api: SaveApi,
  /** For a new theme only: whose copy it is. */
  extra: Pick<CreateThemeInput, 'remixedFrom'> = {},
): Promise<SaveProgress & { theme: CustomTheme }> => {
  let { theme, sent } = progress;
  const uploaded = new Map(progress.uploaded);
  const run = async (step: SaveStep, action: () => Promise<CustomTheme>) => {
    try {
      theme = await action();
    } catch (error) {
      throw new SaveStepError(step, { theme, sent, uploaded }, error);
    }
  };

  if (!theme || sent !== draft) {
    const original = theme;

    await run({ kind: 'theme' }, () =>
      original
        ? api.update({
            id: original._id,
            ...updateFor(draft, original, uploaded),
          })
        : api.create({ ...themePayload(draft, null), ...extra }),
    );
    sent = draft;
  }

  const { _id: id } = theme!;

  for (const slot of BACKGROUND_SLOTS) {
    const { file } = draft.backgrounds[slot];

    if (file && uploaded.get(slot) !== file) {
      await run({ kind: slot }, () => api.uploadBackground(slot, id, file));
      uploaded.set(slot, file);
    }
  }

  for (const moment of THEME_SOUND_EVENTS) {
    const file = draft.sounds[moment]?.file;
    const key = soundKey(moment);

    if (file && uploaded.get(key) !== file) {
      await run({ kind: 'sound', moment }, () =>
        api.uploadSound(moment, id, file),
      );
      uploaded.set(key, file);
    }
  }

  // An upload has no delay of its own: the delays follow, in one update.
  const delays = Object.entries(
    uploadedDelaysPatch(draft.sounds, theme!.themeSounds),
  ).filter(
    ([moment, sound]) =>
      theme!.themeSounds?.[moment as ThemeSoundEventId]?.delayMs !==
      sound?.delayMs,
  );

  if (delays.length > 0) {
    await run({ kind: 'theme' }, () =>
      api.update({ id, themeSounds: Object.fromEntries(delays) }),
    );
  }

  return { theme: theme!, sent, uploaded };
};

/**
 * The draft without the files that didn't go up: what the server has after
 * a save that stopped halfway.
 */
export const savedPart = (
  draft: ThemeDraft,
  { uploaded }: SaveProgress,
): ThemeDraft => {
  const backgrounds = { ...draft.backgrounds };
  const sounds = { ...draft.sounds };

  BACKGROUND_SLOTS.forEach((slot) => {
    const { file } = backgrounds[slot];

    if (file && uploaded.get(slot) !== file) {
      backgrounds[slot] = { url: '', file: null };
    }
  });
  THEME_SOUND_EVENTS.forEach((moment) => {
    const file = sounds[moment]?.file;

    if (file && uploaded.get(soundKey(moment)) !== file) delete sounds[moment];
  });

  return { ...draft, backgrounds, sounds };
};
