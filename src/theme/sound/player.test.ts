import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ThemeSounds } from './source';

import { useGeneralStore } from '@/state/generalStore';
import type { CustomTheme } from '@/types/customTheme';

/*
 * The player over a fake Web Audio: what plays, when, and what the music
 * does. `log` holds the sources started and stopped, by file.
 */

const log: string[] = [];
let sources: FakeSource[] = [];
let elements: FakeAudio[] = [];

class FakeParam {
  value = 1;

  cancelScheduledValues() {}

  setValueAtTime() {}

  linearRampToValueAtTime(value: number) {
    this.value = value;
  }
}

const node = () => ({ connect: vi.fn(), disconnect: vi.fn() });

class FakeSource {
  static duration = 1;

  buffer: { name: string } | null = null;

  onended: (() => void) | null = null;

  connect = vi.fn();

  constructor() {
    sources.push(this);
  }

  start(_: number, offset: number) {
    log.push(`start ${this.buffer?.name}${offset ? ` at ${offset}` : ''}`);
  }

  stop() {
    log.push(`stop ${this.buffer?.name}`);
  }
}

class FakeContext {
  static gains: { gain: FakeParam }[] = [];

  state = 'running';

  currentTime = 0;

  destination = {};

  createGain() {
    const gain = { gain: new FakeParam(), ...node() };

    FakeContext.gains.push(gain);

    return gain;
  }

  createBufferSource() {
    return new FakeSource();
  }

  createMediaElementSource() {
    return node();
  }

  decodeAudioData(data: ArrayBuffer) {
    return Promise.resolve({
      name: new TextDecoder().decode(data),
      // Read as it plays, so a test can change it.
      get duration() {
        return FakeSource.duration;
      },
    });
  }

  resume() {
    return Promise.resolve();
  }
}

class FakeAudio {
  paused = true;

  loop = false;

  volume = 1;

  crossOrigin: string | null = null;

  onended: (() => void) | null = null;

  onerror: (() => void) | null = null;

  constructor(public src = '') {
    elements.push(this);
  }

  play() {
    this.paused = false;

    return Promise.resolve();
  }

  pause() {
    this.paused = true;
  }

  load() {}

  removeAttribute() {}
}

const last = <T>(items: T[]): T => items[items.length - 1];
const url = (name: string) => `https://cdn.test/${name}`;
/** How long each file takes to arrive; absent files are gone. */
let files: Record<string, number> = {};

const setTheme = (themeSounds: ThemeSounds) =>
  useGeneralStore.setState({
    customTheme: { _id: 't', themeSounds } as CustomTheme,
  });

let player: typeof import('./player');
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  log.length = 0;
  sources = [];
  elements = [];
  FakeContext.gains = [];
  FakeSource.duration = 1;
  files = {};
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('fetch', async (address: string) => {
    const name = address.split('/').pop()!;

    if (!(name in files)) return { ok: false, status: 404 };
    await new Promise((resolve) => {
      setTimeout(resolve, files[name]);
    });

    return {
      ok: true,
      blob: async () => ({
        size: name.length,
        arrayBuffer: async () => new TextEncoder().encode(name).buffer,
      }),
    };
  });
  // The same store the fresh player module reads.
  vi.doMock('@/state/generalStore', () => ({ useGeneralStore }));
  useGeneralStore.getState().setSettings({
    disableAllThemeAudio: false,
    themeSoundVolume: 100,
    themeAmbienceVolume: 100,
  });
  player = await import('./player');
});

afterEach(() => {
  player.stopAllSounds();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.doUnmock('@/state/generalStore');
});

const prepare = async (sounds: ThemeSounds) => {
  Object.values(sounds).forEach((slot) => {
    files[slot!.url.split('/').pop()!] ??= 0;
  });
  setTheme(sounds);
  player.prepareSounds(Object.values(sounds).map((slot) => slot!.url));
  await settle(1);
};

describe('effects', () => {
  it('plays a loaded sound without another request', async () => {
    await prepare({ douzePoints: { url: url('douze') } });

    const fetched = vi.fn();

    vi.stubGlobal('fetch', fetched);
    player.playSound('douzePoints');
    await settle();

    expect(log).toEqual(['start douze']);
    expect(fetched).not.toHaveBeenCalled();
  });

  it('starts the same moment again from the top', async () => {
    await prepare({ pointsAwarded: { url: url('points') } });
    player.playSound('pointsAwarded');
    await settle();
    player.playSound('pointsAwarded');
    await settle();

    expect(log).toEqual(['start points', 'stop points', 'start points']);
  });

  it('waits for the delay, and a moment that is over never starts', async () => {
    await prepare({
      douzePoints: { url: url('douze'), delayMs: 500 },
      voteIntro: { url: url('intro'), delayMs: 500 },
    });
    player.playSound('douzePoints');
    player.playSound('voteIntro');
    await settle(400);
    player.stopSound('voteIntro');
    expect(log).toEqual([]);
    await settle(200);

    expect(log).toEqual(['start douze']);
  });

  it('keeps two short sounds, and never pushes out a long one', async () => {
    await prepare({
      finalReveal: { url: url('reveal') },
      pointsAwarded: { url: url('a') },
      douzePoints: { url: url('b') },
      newLeader: { url: url('c') },
    });
    player.playSound('finalReveal');
    await settle();
    player.playSound('pointsAwarded');
    await settle();
    player.playSound('douzePoints');
    await settle();
    player.playSound('newLeader');
    await settle();

    expect(log).toEqual([
      'start reveal',
      'start a',
      'start b',
      'start c',
      'stop a',
    ]);
  });

  it('skips a sound that is not there in time, but waits for the first one', async () => {
    files = { late: 1000, opening: 1000 };
    setTheme({
      pointsAwarded: { url: url('late') },
      stageStart: { url: url('opening') },
    });
    player.prepareSounds([url('late'), url('opening')]);
    player.playSound('pointsAwarded');
    player.playSound('stageStart');
    await settle(3000);

    expect(log).toEqual(['start opening']);
  });

  it('says nothing when the file is gone, sound is off or there is none', async () => {
    setTheme({ winner: { url: url('gone') }, douzePoints: { url: url('d') } });
    files = { d: 0 };
    player.prepareSounds([url('gone'), url('d')]);
    player.playSound('winner');
    player.playSound('stageStart');
    await settle(4000);
    useGeneralStore.getState().setSettings({ disableAllThemeAudio: true });
    player.playSound('douzePoints');
    await settle(10);

    expect(log).toEqual([]);
  });

  it('holds a paused parade and goes on from there', async () => {
    await prepare({ flagParade: { url: url('parade') } });
    player.playSound('flagParade');
    await settle();
    player.holdSound('flagParade');
    player.resumeSound('flagParade');

    expect(log).toEqual(['start parade', 'stop parade', 'start parade']);
  });
});

describe('the end of a moment', () => {
  const present = (isPresenting: boolean, presentationSpeedSeconds = 5) =>
    useGeneralStore.setState((state) => ({
      presentationSettings: {
        ...state.presentationSettings,
        isPresenting,
        presentationSpeedSeconds,
      },
    }));

  afterEach(() => present(false));

  it('fades the sound before, also when the theme has none for the next', async () => {
    await prepare({ stageStart: { url: url('start') } });
    player.playSound('stageStart');
    await settle(3000);
    player.playSound('pointsAwarded');

    expect(log).toEqual(['start start', 'stop start']);
  });

  it('leaves together what is given together, and never ends a big moment', async () => {
    await prepare({
      winner: { url: url('winner') },
      pointsAwarded: { url: url('points') },
      douzePoints: { url: url('douze') },
    });
    player.playSound('winner');
    await settle(2000);
    player.playSound('pointsAwarded');
    await settle(100);
    player.playSound('douzePoints');
    await settle();

    expect(log).toEqual(['start winner', 'start points', 'start douze']);
  });

  it('fades a televote number before the next step of a presentation', async () => {
    await prepare({ televotePointsReveal: { url: url('number') } });
    present(true);
    player.playSound('televotePointsReveal');
    await settle(1900);
    expect(log).toEqual(['start number']);
    // A step is 2.5 s at the default speed.
    await settle(200);
    expect(log).toEqual(['start number', 'stop number']);

    log.length = 0;
    present(false);
    player.playSound('televotePointsReveal');
    await settle(10_000);
    expect(log).toEqual(['start number']);
  });
});

describe('music', () => {
  it('steps aside for any long track, and is back when it ends', async () => {
    FakeSource.duration = 60;
    await prepare({
      simulationBackground: { url: url('music') },
      stageComplete: { url: url('track') },
    });
    player.syncMusic(true);
    await settle(10);

    const music = last(elements.filter((element) => element.loop));

    player.playSound('stageComplete');
    await settle(1000);
    expect(music.paused).toBe(true);
    // Started again: no music in between.
    player.playSound('stageComplete');
    expect(music.paused).toBe(true);
    await settle(1000);
    expect(music.paused).toBe(true);
    // The next stage.
    player.playSound('stageStart');
    await settle(10);
    expect(music.paused).toBe(false);

    FakeSource.duration = 5;
    player.playSound('stageComplete');
    await settle(1000);
    expect(music.paused).toBe(false);
  });

  const music = () => elements.find((element) => element.loop)!;

  it('steps aside for the reveal, and only for the winner until it is gone', async () => {
    await prepare({
      simulationBackground: { url: url('music') },
      finalReveal: { url: url('reveal') },
      winner: { url: url('winner') },
    });
    player.syncMusic(true);
    await settle(10);
    expect(music().paused).toBe(false);

    player.playSound('finalReveal');
    await settle(1000);
    expect(music().paused).toBe(true);

    // The result: the winner's sound comes a moment later.
    player.stopRevealSound();
    await settle(2000);
    expect(music().paused).toBe(true);

    player.playSound('winner');
    await settle(10);
    last(sources).onended?.();
    await settle(2000);
    expect(music().paused).toBe(true);

    player.endWinnerSound();
    await settle(10);
    expect(music().paused).toBe(false);
  });

  it('comes back after the parade, not when a short track runs out', async () => {
    await prepare({
      simulationBackground: { url: url('music') },
      flagParade: { url: url('parade') },
    });
    player.syncMusic(true);
    await settle(10);
    player.playSound('flagParade');
    await settle(1000);
    last(sources).onended?.();
    await settle(1000);
    expect(music().paused).toBe(true);

    player.stopSound('flagParade');
    await settle(10);
    expect(music().paused).toBe(false);
  });

  it('is silent under a dialog, whatever ends meanwhile', async () => {
    await prepare({
      simulationBackground: { url: url('music') },
      flagParade: { url: url('parade') },
    });
    player.syncMusic(true);
    await settle(10);

    const music = last(elements.filter((element) => element.loop));

    player.playSound('flagParade');
    await settle(1000);
    player.setMusicAside(true);
    player.stopSound('flagParade');
    await settle(2000);
    expect(music.paused).toBe(true);
    player.setMusicAside(false);
    await settle(10);
    expect(music.paused).toBe(false);
  });

  it('goes on under a big moment the theme has no sound for', async () => {
    await prepare({ simulationBackground: { url: url('music') } });
    player.syncMusic(true);
    await settle(10);
    player.playSound('finalReveal');
    await settle(4000);

    expect(music().paused).toBe(false);
  });

  it('plays a link that may not be read as a plain element', async () => {
    await prepare({ simulationBackground: { url: url('music') } });
    player.syncMusic(true);
    await settle(10);
    expect(music().crossOrigin).toBe('anonymous');

    music().onerror?.();
    await settle(10);

    const plain = last(elements.filter((element) => element.loop));

    expect(plain.crossOrigin).toBeNull();
    expect(plain.paused).toBe(false);
    useGeneralStore.getState().setSettings({ themeAmbienceVolume: 40 });
    expect(plain.volume).toBeCloseTo(0.4);
  });
});
