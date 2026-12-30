import { dropSoundCopy, keepSoundCopy, readSoundCopy } from './deviceCopies';
import { getEffectsVolume, getMusicVolume, getThemeSound } from './source';

import { getStepMs } from '@/boardScreens/pace';
import { IS_NATIVE_APP } from '@/native/platform';
import { useGeneralStore } from '@/state/generalStore';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

/*
 * The one player of a show's sounds (docs/sound-library.md §6): effects
 * loaded when the show starts, so they play on time, and streamed background
 * music that steps aside for the big moments.
 *
 * Everything goes through Web Audio gains: iPhones ignore an audio element's
 * `volume`, so the sliders did nothing there. A link on another site that
 * doesn't allow reading its file falls back to a plain element.
 */

/** At most this many short effects at once; the oldest stops first. */
const MAX_EFFECTS = 2;
/** Bigger files play from memory as a stream instead of being decoded whole. */
const MAX_DECODED_BYTES = 700 * 1024;
const FADE_MS = 400;
/** A sound started again: soft enough not to click. */
const RESTART_FADE_MS = 120;
/** The show has moved on to its next moment. */
const NEXT_MOMENT_FADE_MS = 600;
/** Sounds that belong together (points and their 12) start this close. */
const TOGETHER_MS = 500;
const MUSIC_FADE_MS = 700;

/**
 * How late a sound that's still loading may start. The first ones of a show
 * begin right when loading does; the others would only be in the way.
 */
const GRACE_MS: Partial<Record<ThemeSoundEventId, number>> = {
  stageStart: 2500,
  flagParade: 4000,
  finalReveal: 3000,
  winner: 3000,
};
const DEFAULT_GRACE_MS = 300;

/** The moments the music steps aside for, when the theme has a sound there. */
const MUSIC_PAUSERS: readonly ThemeSoundEventId[] = [
  'flagParade',
  'finalReveal',
  'winner',
];
/** They last as long as their moment: short effects don't push them out. */
const isLong = (moment: ThemeSoundEventId) => MUSIC_PAUSERS.includes(moment);
/** From this length a sound is music itself: two tracks at once is noise. */
const TRACK_SECONDS = 20;

/** A presentation plays these every step, so each fades before the next. */
const EVERY_STEP: readonly ThemeSoundEventId[] = [
  'televotePointsReveal',
  'qualifierPicked',
];
const STEP_FADE_MS = 500;
const MIN_STEP_SOUND_MS = 300;

/** When a sound starts fading by itself, or null: it may play out. */
const getFadeAtMs = (moment: ThemeSoundEventId, delayMs: number) => {
  const { isPresenting, presentationSpeedSeconds } =
    useGeneralStore.getState().presentationSettings;

  if (!isPresenting || !EVERY_STEP.includes(moment)) return null;

  return Math.max(
    MIN_STEP_SOUND_MS,
    getStepMs(presentationSpeedSeconds) - delayMs - STEP_FADE_MS,
  );
};

// ── The context ──────────────────────────────────────────────────────────

interface Output {
  context: AudioContext;
  effects: GainNode;
  music: GainNode;
}

let output: Output | null = null;
let isWatchingSettings = false;

const now = () => output?.context.currentTime ?? 0;

const rampTo = (gain: GainNode, value: number, ms: number) => {
  const { gain: param } = gain;

  param.cancelScheduledValues(now());
  param.setValueAtTime(param.value, now());
  param.linearRampToValueAtTime(value, now() + ms / 1000);
};

const UNLOCK_EVENTS = ['pointerdown', 'touchend', 'keydown'] as const;

/** Browsers start silent until the first tap or key. */
const unlock = () => {
  const { context } = output ?? {};

  if (context && context.state !== 'running') {
    void context.resume().catch(() => {});
  }
  if (music?.isBlocked) startMusicElement();
};

const applyVolumes = () => {
  if (output) {
    rampTo(output.effects, getEffectsVolume(), 60);
    rampTo(output.music, getMusicVolume(), 60);
  }
  voices.forEach((voice) => voice.setPlainVolume(getEffectsVolume()));
  music?.setPlainVolume(getMusicVolume());
};

const watchSettings = () => {
  if (isWatchingSettings) return;
  isWatchingSettings = true;

  let effects = getEffectsVolume();
  let ambience = getMusicVolume();

  useGeneralStore.subscribe(() => {
    const nextEffects = getEffectsVolume();
    const nextAmbience = getMusicVolume();

    if (nextEffects === effects && nextAmbience === ambience) return;
    effects = nextEffects;
    ambience = nextAmbience;
    applyVolumes();
  });
};

const getOutput = (): Output | null => {
  if (output || typeof window === 'undefined') return output;

  const Context =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  watchSettings();
  if (!Context) return null;

  // An iPhone's silent switch mutes Web Audio in Safari, but not the audio
  // elements used before: the website keeps its sound. The app always
  // followed the switch, and still does.
  const { audioSession } = navigator as Navigator & {
    audioSession?: { type: string };
  };

  if (audioSession && !IS_NATIVE_APP) audioSession.type = 'playback';

  const context = new Context();
  const effects = context.createGain();
  const musicGain = context.createGain();

  effects.gain.value = getEffectsVolume();
  musicGain.gain.value = getMusicVolume();
  effects.connect(context.destination);
  musicGain.connect(context.destination);
  output = { context, effects, music: musicGain };

  UNLOCK_EVENTS.forEach((name) =>
    window.addEventListener(name, unlock, { capture: true, passive: true }),
  );
  // iOS interrupts the context for a call or in the background.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) unlock();
  });

  return output;
};

// ── Loading ──────────────────────────────────────────────────────────────

type Loaded =
  | { kind: 'buffer'; buffer: AudioBuffer }
  /** In memory, played by an element. */
  | { kind: 'file'; objectUrl: string }
  /** Another site's, which only an element may play. */
  | { kind: 'link' };

interface Entry {
  loaded: Loaded | null;
  promise: Promise<Loaded | null>;
}

const entries = new Map<string, Entry>();

const download = async (url: string): Promise<Blob | 'gone' | 'unreadable'> => {
  try {
    const response = await fetch(url);

    if (response.ok) return await response.blob();

    return 'gone';
  } catch {
    return 'unreadable';
  }
};

/** The kept copy is played; that the file still exists is checked after. */
const checkCopy = async (url: string) => {
  try {
    const { status } = await fetch(url, { method: 'HEAD' });

    if (status !== 404) return;
    await dropSoundCopy(url);
    entries.delete(url);
  } catch {
    // Offline.
  }
};

const load = async (url: string): Promise<Loaded | null> => {
  let blob = await readSoundCopy(url);

  if (blob) {
    void checkCopy(url);
  } else {
    const file = await download(url);

    if (file === 'gone') return null;
    if (file === 'unreadable') return { kind: 'link' };
    blob = file;
    void keepSoundCopy(url, blob);
  }

  const context = getOutput()?.context;

  if (context && blob.size <= MAX_DECODED_BYTES) {
    try {
      return {
        kind: 'buffer',
        buffer: await context.decodeAudioData(await blob.arrayBuffer()),
      };
    } catch {
      // A format Web Audio can't decode here (Ogg in Safari): the element may.
    }
  }

  return { kind: 'file', objectUrl: URL.createObjectURL(blob) };
};

const getEntry = (url: string): Entry => {
  const known = entries.get(url);

  if (known) return known;

  const entry: Entry = { loaded: null, promise: Promise.resolve(null) };

  entry.promise = load(url).then((loaded) => {
    entry.loaded = loaded;

    return loaded;
  });
  entries.set(url, entry);

  return entry;
};

/** Loads a show's effects, and lets go of the ones it doesn't have. */
export const prepareSounds = (urls: string[]) => {
  entries.forEach((entry, url) => {
    if (urls.includes(url)) return;
    entries.delete(url);
    void entry.promise.then((loaded) => {
      if (loaded?.kind === 'file') URL.revokeObjectURL(loaded.objectUrl);
    });
  });
  if (urls.length === 0) return;
  getOutput();
  urls.forEach(getEntry);
};

// ── Effects ──────────────────────────────────────────────────────────────

interface Voice {
  moment: ThemeSoundEventId;
  startedAt: number;
  stop: (fadeMs: number) => void;
  hold: () => void;
  resume: () => void;
  /** Only for what doesn't go through the gains. */
  setPlainVolume: (volume: number) => void;
}

/** Oldest first. */
const voices = new Set<Voice>();
/** Sounds waiting for their delay or their file. */
const pending = new Map<ThemeSoundEventId, () => void>();

const isRunning = async (context: AudioContext) => {
  if (context.state === 'running') return true;
  // Never awaited: without a tap it may not settle at all.
  void context.resume().catch(() => {});
  await new Promise((resolve) => {
    setTimeout(resolve, 200);
  });

  // `resume` changes the state behind TypeScript's back.
  return (context.state as AudioContextState) === 'running';
};

const playBuffer = (
  { context, effects }: Output,
  moment: ThemeSoundEventId,
  buffer: AudioBuffer,
  onEnd: (voice: Voice) => void,
  onTrack: () => void,
): Voice => {
  const gain = context.createGain();
  let source: AudioBufferSourceNode | null = null;
  let startedAt = 0;
  let offset = 0;

  gain.connect(effects);

  const start = () => {
    source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.onended = () => {
      gain.disconnect();
      onEnd(voice);
    };
    startedAt = context.currentTime - offset;
    source.start(0, offset);
  };
  const halt = (at?: number) => {
    if (!source) return;
    source.onended = null;
    source.stop(at);
    source = null;
  };
  const voice: Voice = {
    moment,
    startedAt: Date.now(),
    stop: (fadeMs) => {
      rampTo(gain, 0, fadeMs);
      halt(context.currentTime + fadeMs / 1000);
      onEnd(voice);
    },
    hold: () => {
      offset = context.currentTime - startedAt;
      halt();
    },
    resume: () => {
      if (!source) start();
    },
    setPlainVolume: () => {},
  };

  start();
  if (buffer.duration >= TRACK_SECONDS) onTrack();

  return voice;
};

const playElement = (
  out: Output | null,
  moment: ThemeSoundEventId,
  url: string,
  isReadable: boolean,
  onEnd: (voice: Voice) => void,
  onTrack: () => void,
): Voice => {
  const element = new Audio(url);
  const gain = out && isReadable ? out.context.createGain() : null;

  if (out && gain) {
    out.context.createMediaElementSource(element).connect(gain);
    gain.connect(out.effects);
  } else {
    element.volume = getEffectsVolume();
  }

  const finish = () => {
    element.onended = null;
    element.onerror = null;
    element.onloadedmetadata = null;
    element.pause();
    element.removeAttribute('src');
    element.load();
    gain?.disconnect();
  };
  const voice: Voice = {
    moment,
    startedAt: Date.now(),
    stop: (fadeMs) => {
      onEnd(voice);
      if (gain) {
        rampTo(gain, 0, fadeMs);
        setTimeout(finish, fadeMs);
      } else {
        finish();
      }
    },
    hold: () => element.pause(),
    resume: () => void element.play().catch(() => {}),
    setPlainVolume: (volume) => {
      if (!gain) element.volume = volume;
    },
  };
  const end = () => {
    finish();
    onEnd(voice);
  };

  element.onended = end;
  element.onerror = end;
  element.onloadedmetadata = () => {
    if (element.duration >= TRACK_SECONDS) onTrack();
  };
  element.play().catch(end);

  return voice;
};

const onVoiceEnd = (voice: Voice) => {
  voices.delete(voice);
  // The big moments give the music back themselves, when they're over.
  if (voice.moment !== restarting) endTrack(voice.moment);
};

/** The moment whose track starts again: the music stays aside meanwhile. */
let restarting: ThemeSoundEventId | null = null;

/** A track in an ordinary moment is over: music again. */
const endTrack = (moment: ThemeSoundEventId) => {
  if (!isLong(moment) && pausers.has(moment) && !getVoice(moment)) {
    letMusicBack(moment);
  }
};

const start = async (
  moment: ThemeSoundEventId,
  { url, delayMs }: { url: string; delayMs: number },
  isCancelled: () => boolean,
) => {
  const entry = getEntry(url);

  if (!entry.loaded) {
    await Promise.race([
      entry.promise,
      new Promise((resolve) => {
        setTimeout(resolve, GRACE_MS[moment] ?? DEFAULT_GRACE_MS);
      }),
    ]);
  }

  const { loaded } = entry;

  if (isCancelled()) return;

  const out = getOutput();
  const canPlay = !!loaded && (!out || (await isRunning(out.context)));

  if (isCancelled()) return;
  // Not there in time: skipped, never late over the next one.
  if (!canPlay) {
    endTrack(moment);

    return;
  }

  pending.delete(moment);

  const onTrack = () => {
    if (!isLong(moment)) pauseMusicFor(moment);
  };
  const voice =
    loaded.kind === 'buffer' && out
      ? playBuffer(out, moment, loaded.buffer, onVoiceEnd, onTrack)
      : playElement(
          out,
          moment,
          loaded.kind === 'file' ? loaded.objectUrl : url,
          loaded.kind === 'file',
          onVoiceEnd,
          onTrack,
        );

  voices.add(voice);
  if (isLong(moment)) pauseMusicFor(moment);

  const fadeAt = getFadeAtMs(moment, delayMs);

  if (fadeAt !== null) {
    setTimeout(() => {
      if (voices.has(voice)) voice.stop(STEP_FADE_MS);
    }, fadeAt);
  }

  const short = [...voices].filter((v) => !isLong(v.moment));

  if (short.length > MAX_EFFECTS) short[0].stop(0);
};

const getVoice = (moment: ThemeSoundEventId) =>
  [...voices].find((voice) => voice.moment === moment);

const cutSound = (moment: ThemeSoundEventId, fadeMs: number) => {
  pending.get(moment)?.();
  getVoice(moment)?.stop(fadeMs);
};

/**
 * A moment is over: its sound stops, on its way or playing. Only now does the
 * music come back, not when a clip shorter than its moment runs out. After
 * the winner it doesn't (`endWinnerSound`).
 */
export const stopSound = (moment: ThemeSoundEventId, fadeMs = FADE_MS) => {
  cutSound(moment, fadeMs);
  if (moment !== 'winner' && pausers.has(moment)) letMusicBack(moment);
};

/** The show moves on: what sounded before fades, whatever its length. */
const endEarlierSounds = (moment: ThemeSoundEventId) => {
  const time = Date.now();

  [...voices].forEach((voice) => {
    if (
      voice.moment !== moment &&
      !isLong(voice.moment) &&
      time - voice.startedAt >= TOGETHER_MS
    ) {
      voice.stop(NEXT_MOMENT_FADE_MS);
    }
  });
};

/**
 * Plays a moment's sound from its start, if the theme has one. Also without
 * one, the moment before it is over.
 */
export const playSound = (moment: ThemeSoundEventId) => {
  const sound = getThemeSound(moment);

  endEarlierSounds(moment);
  restarting = moment;
  cutSound(moment, RESTART_FADE_MS);
  restarting = null;
  if (!sound || getEffectsVolume() <= 0) {
    endTrack(moment);

    return;
  }

  let isCancelled = false;
  const timer = setTimeout(
    () => void start(moment, sound, () => isCancelled),
    sound.delayMs,
  );

  pending.set(moment, () => {
    isCancelled = true;
    clearTimeout(timer);
    pending.delete(moment);
  });
};

/** A paused presentation holds a long sound where it is. */
export const holdSound = (moment: ThemeSoundEventId) =>
  getVoice(moment)?.hold();
export const resumeSound = (moment: ThemeSoundEventId) =>
  getVoice(moment)?.resume();

/** Everything but the music. */
export const stopEffects = (fadeMs = 120) => {
  [...pending.values()].forEach((cancel) => cancel());
  [...voices].forEach((voice) => stopSound(voice.moment, fadeMs));
};

// ── Background music ─────────────────────────────────────────────────────

interface Music {
  url: string;
  element: HTMLAudioElement;
  /** Fades it for the big moments; null for a plain element. */
  duck: GainNode | null;
  isBlocked: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  setPlainVolume: (volume: number) => void;
}

let music: Music | null = null;
/** What has the music's place: a moment, or a dialog where sounds are tried. */
const pausers = new Set<ThemeSoundEventId | 'dialog'>();

function startMusicElement() {
  const current = music;

  if (!current || pausers.size > 0) return;

  current.element.play().then(
    () => {
      current.isBlocked = false;
    },
    () => {
      // Waits for the first tap (`unlock`).
      current.isBlocked = true;
    },
  );
}

const createMusic = (url: string, isReadable: boolean): Music => {
  const out = getOutput();
  const element = new Audio();
  let duck: GainNode | null = null;

  element.loop = true;
  if (out && isReadable) {
    element.crossOrigin = 'anonymous';
    duck = out.context.createGain();
    out.context.createMediaElementSource(element).connect(duck);
    duck.connect(out.music);
  } else {
    element.volume = getMusicVolume();
  }
  element.src = url;

  return {
    url,
    element,
    duck,
    isBlocked: false,
    timer: null,
    setPlainVolume: (volume) => {
      if (!duck) element.volume = volume;
    },
  };
};

const setMusicTimer = (current: Music, ms: number, run: () => void) => {
  if (current.timer) clearTimeout(current.timer);
  current.timer = setTimeout(() => {
    current.timer = null;
    run();
  }, ms);
};

const dropMusic = () => {
  if (!music) return;

  const { element, duck, timer } = music;

  if (timer) clearTimeout(timer);
  element.onerror = null;
  element.pause();
  element.removeAttribute('src');
  element.load();
  duck?.disconnect();
  music = null;
};

const startMusic = (url: string, delayMs: number, isReadable: boolean) => {
  dropMusic();

  const next = createMusic(url, isReadable);

  music = next;
  if (isReadable) {
    // Another site's file may only be played plainly.
    next.element.onerror = () => {
      if (music === next) startMusic(url, 0, false);
    };
  }
  setMusicTimer(next, delayMs, startMusicElement);
};

function pauseMusicFor(moment: ThemeSoundEventId | 'dialog') {
  pausers.add(moment);

  const current = music;

  if (!current) return;
  if (current.duck) rampTo(current.duck, 0, MUSIC_FADE_MS);
  setMusicTimer(current, current.duck ? MUSIC_FADE_MS : 0, () =>
    current.element.pause(),
  );
}

function letMusicBack(moment?: ThemeSoundEventId | 'dialog') {
  if (moment) pausers.delete(moment);
  else pausers.clear();

  if (!music || pausers.size > 0) return;
  if (music.timer) clearTimeout(music.timer);
  music.timer = null;
  startMusicElement();
  if (music.duck) rampTo(music.duck, 1, MUSIC_FADE_MS * 2);
}

/**
 * The reveal's sound stops at the result, and the winner's comes a moment
 * later: the music doesn't come back in between.
 */
export const stopRevealSound = () => {
  if (
    pausers.has('finalReveal') &&
    getThemeSound('winner') &&
    getEffectsVolume() > 0
  ) {
    pausers.add('winner');
  }
  stopSound('finalReveal', FADE_MS);
};

/** No music under a dialog where sounds are listened to. */
export const setMusicAside = (isAside: boolean) => {
  if (isAside) pauseMusicFor('dialog');
  else if (pausers.has('dialog')) letMusicBack('dialog');
};

/** The winner's gone (another stage, a restart, an undo): music again. */
export const endWinnerSound = () => {
  stopSound('winner');
  if (pausers.has('winner')) letMusicBack('winner');
};

/** Loops the theme's background music while a contest is on screen. */
export const syncMusic = (isShowOn: boolean) => {
  const sound = isShowOn ? getThemeSound('simulationBackground') : null;

  // Without sound nothing is downloaded either.
  if (!sound || getMusicVolume() <= 0) {
    if (!sound || !music) {
      dropMusic();
      pausers.clear();
    } else {
      music.element.pause();
    }

    return;
  }
  if (music?.url !== sound.url) {
    startMusic(sound.url, sound.delayMs, true);

    return;
  }
  if (music.element.paused && !music.timer) startMusicElement();
};

/** The show has left the screen. */
export const stopAllSounds = () => {
  stopEffects();
  dropMusic();
  pausers.clear();
};
