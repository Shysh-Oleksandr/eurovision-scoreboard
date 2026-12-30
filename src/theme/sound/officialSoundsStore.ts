import { create } from 'zustand';

import { api } from '@/api/client';
import { readAppAsset, writeAppAsset } from '@/helpers/indexedDB';
import type { OfficialThemeSoundsResponse } from '@/types/soundLibrary';

/*
 * The official themes' sounds, approved on the admin page and live without a
 * release (docs/sound-library.md §5). Fetched once per launch; the last
 * answer is kept on the device for shows without a connection.
 */

const COPY_KEY = 'officialThemeSounds';

type OfficialThemes = OfficialThemeSoundsResponse['themes'];

interface OfficialSoundsState {
  /** Null until the first answer. */
  themes: OfficialThemes | null;
}

export const useOfficialSoundsStore = create<OfficialSoundsState>(() => ({
  themes: null,
}));

export const getOfficialSounds = (themeId: string) =>
  useOfficialSoundsStore.getState().themes?.[themeId]?.sounds;

const isThemes = (value: unknown): value is OfficialThemes =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

let loading: Promise<void> | null = null;

const load = async () => {
  try {
    const { data } = await api.get<OfficialThemeSoundsResponse>(
      '/sounds/official',
    );

    if (!isThemes(data?.themes)) return;

    useOfficialSoundsStore.setState({ themes: data.themes });
    void writeAppAsset(COPY_KEY, data.themes);
  } catch {
    // Offline, or a backend without the library: what the device has.
    const copy = await readAppAsset(COPY_KEY);

    if (isThemes(copy) && !useOfficialSoundsStore.getState().themes) {
      useOfficialSoundsStore.setState({ themes: copy });
    }
    // The next show asks again.
    loading = null;
  }
};

export const loadOfficialSounds = () => {
  loading ??= load();

  return loading;
};
