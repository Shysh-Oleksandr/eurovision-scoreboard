import { describe, expect, it } from 'vitest';

import { soundFileProblem } from './soundFiles';
import {
  findUsedSet,
  picksGoneFromLibrary,
  slotFromSound,
  slotsFromSet,
  slotsFromTheme,
  type SoundSlots,
  themeSoundsOfSlots,
  themeSoundsPatch,
  uploadedDelaysPatch,
} from './soundSlots';

import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import type { LibrarySound, SoundSet } from '@/types/soundLibrary';

const sound = (id: string, moment: ThemeSoundEventId): LibrarySound => ({
  _id: id,
  url: `https://cdn.example.com/sounds/library/${id}.mp3`,
  durationMs: 1000,
  peaks: [],
  moments: [moment],
  label: { moment, year: '2025' },
  fans: 1,
});

const SOUNDS = [
  sound('douze', 'douzePoints'),
  sound('winner', 'winner'),
  sound('jury', 'pointsAwarded'),
  sound('music', 'simulationBackground'),
];
const byId = new Map(SOUNDS.map((s) => [s._id, s]));
const set: SoundSet = {
  _id: 'set-2025',
  year: '2025',
  sounds: { douzePoints: 'douze', winner: 'winner', pointsAwarded: 'jury' },
};
const file = new File(['x'], 'mine.mp3', { type: 'audio/mpeg' });

describe('theme sounds as a save sends them', () => {
  const saved = {
    douzePoints: { url: 'https://cdn.example.com/a.mp3', delayMs: 500 },
    winner: { url: 'https://cdn.example.com/b.mp3', key: 'k' },
  };

  it('sends links with their delays, and nothing of the label', () => {
    const slots = { ...slotsFromTheme(saved), ...slotsFromSet(set, byId) };

    expect(themeSoundsPatch(slots, saved, true)).toEqual({
      douzePoints: { url: byId.get('douze')!.url },
      winner: { url: byId.get('winner')!.url },
      pointsAwarded: { url: byId.get('jury')!.url },
    });
    expect(themeSoundsPatch(slotsFromTheme(saved), saved, true)).toEqual({
      douzePoints: { url: 'https://cdn.example.com/a.mp3', delayMs: 500 },
      winner: { url: 'https://cdn.example.com/b.mp3' },
    });
  });

  it('clears what an existing theme lost, never on a new one', () => {
    expect(themeSoundsPatch({}, saved, true)).toEqual({
      douzePoints: null,
      winner: null,
    });
    expect(themeSoundsPatch({}, saved, false)).toEqual({});
  });

  it('leaves files to their upload, then patches their delays', () => {
    const slots: SoundSlots = {
      douzePoints: { url: '', file, delayMs: 750 },
      winner: { url: '', file },
    };

    // Not null either: the upload replaces the old sound.
    expect(themeSoundsPatch(slots, saved, true)).toEqual({});
    expect(themeSoundsOfSlots(slots, '__file__')).toEqual({
      douzePoints: { url: '__file__' },
      winner: { url: '__file__' },
    });
    expect(
      uploadedDelaysPatch(slots, {
        douzePoints: { url: 'https://cdn.example.com/up.mp3', key: 'u' },
        winner: { url: 'https://cdn.example.com/up2.mp3', key: 'u2' },
      }),
    ).toEqual({
      douzePoints: { url: 'https://cdn.example.com/up.mp3', delayMs: 750 },
    });
  });
});

describe('findUsedSet', () => {
  const used = (slots: SoundSlots) => findUsedSet(slots, [set], byId);

  it('knows the set and how many sounds differ from it', () => {
    const slots = slotsFromSet(set, byId);

    expect(used(slots)).toEqual({ set, changed: 0 });
    expect(
      used({
        ...slots,
        simulationBackground: slotFromSound(byId.get('music')!),
      }),
    ).toEqual({ set, changed: 1 });
    expect(used({ ...slots, winner: { url: '', file } })).toEqual({
      set,
      changed: 1,
    });
  });

  it('recognises an identical upload by the id the server gave it', () => {
    expect(
      used({
        ...slotsFromSet(set, byId),
        winner: {
          url: 'https://cdn.example.com/themes/sounds/own.mp3',
          librarySoundId: 'winner',
        },
      }),
    ).toEqual({ set, changed: 0 });
  });

  it('names no set once half of it is gone', () => {
    const { douzePoints } = slotsFromSet(set, byId);

    expect(used({ douzePoints })).toBeNull();
    expect(used({})).toBeNull();
  });
});

describe('picksGoneFromLibrary', () => {
  const library = { sounds: SOUNDS, sets: [set], blockedUrls: [] };

  it('names only what was picked and has left the library', () => {
    const slots: SoundSlots = {
      ...slotsFromSet(set, byId),
      // From the theme as it was: keeps its sound whatever the library has.
      stageStart: {
        url: 'https://cdn.example.com/old.mp3',
        librarySoundId: 'z',
      },
    };

    expect(picksGoneFromLibrary(slots, library)).toEqual([]);
    expect(
      picksGoneFromLibrary(slots, {
        ...library,
        sounds: SOUNDS.filter((s) => s._id !== 'winner'),
      }),
    ).toEqual(['winner']);
  });

  it('names any sound removed everywhere', () => {
    expect(
      picksGoneFromLibrary(
        { stageStart: { url: 'https://cdn.example.com/old.mp3' } },
        { ...library, blockedUrls: ['https://cdn.example.com/old.mp3'] },
      ),
    ).toEqual(['stageStart']);
  });
});

describe('soundFileProblem', () => {
  const sized = (bytes: number) => {
    const f = new File(['x'], 'a.mp3', { type: 'audio/mpeg' });

    Object.defineProperty(f, 'size', { value: bytes });

    return f;
  };

  it('takes up to 5 MB, as the backend does', () => {
    expect(soundFileProblem(sized(5 * 1024 * 1024))).toBeNull();
    expect(soundFileProblem(sized(5 * 1024 * 1024 + 1))).toBe('tooLarge');
  });

  it('goes by the name when the system gives no type', () => {
    expect(soundFileProblem(new File(['x'], 'a.OGG'))).toBeNull();
    expect(soundFileProblem(new File(['x'], 'a.txt'))).toBe('unsupported');
    expect(
      soundFileProblem(new File(['x'], 'a.mp4', { type: 'video/mp4' })),
    ).toBe('unsupported');
  });
});
