import { isOffline } from '@/state/connectivityStore';

/** What loading a sound's start says about it. */
export type SoundCheck =
  | { state: 'plays'; durationMs?: number }
  | { state: 'broken' }
  /** No answer, or a format this device can't judge. */
  | { state: 'unknown' };

const TIMEOUT_MS = 12_000;

/** A file DouzePoints hosts: a fan's upload or the library's copy. */
export const isHostedSound = (url: string) =>
  /\/(themes\/sounds|sounds\/library)\//.test(url);

/** Older iPhones don't play these: that says nothing about the file. */
const isForeignFormat = (url: string) => {
  const type = /\.(ogg|oga|opus|webm)(?:[?#]|$)/i.exec(url)?.[1].toLowerCase();

  return (
    !!type &&
    !document
      .createElement('audio')
      .canPlayType(type === 'webm' ? 'audio/webm' : 'audio/ogg')
  );
};

/**
 * The audio element fails the same way for a missing file and a lost
 * connection. Only a server that answers makes it the file's fault, or a
 * host that's gone while the rest of the internet is there.
 */
const isConnectionToBlame = async (url: string) => {
  try {
    await fetch(url, { method: 'HEAD', mode: 'no-cors' });

    return false;
  } catch {
    return isOffline() || isHostedSound(url);
  }
};

const load = (url: string) =>
  new Promise<SoundCheck>((resolve) => {
    const audio = new Audio();
    const finish = (check: SoundCheck) => {
      window.clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      audio.load();
      resolve(check);
    };
    const timer = window.setTimeout(
      () => finish({ state: 'unknown' }),
      TIMEOUT_MS,
    );

    audio.preload = 'metadata';
    audio.onloadedmetadata = () =>
      finish({
        state: 'plays',
        ...(Number.isFinite(audio.duration) && {
          durationMs: audio.duration * 1000,
        }),
      });
    audio.onerror = () => finish({ state: 'broken' });
    audio.src = url;
  });

/**
 * Loads only the sound's start, to learn its length or that it can't play.
 * An audio element does it: sounds come from hosts without CORS.
 */
export const checkSound = async (
  source: string | File,
): Promise<SoundCheck> => {
  if (typeof source !== 'string') {
    const objectUrl = URL.createObjectURL(source);

    try {
      return await load(objectUrl);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  if (isForeignFormat(source)) return { state: 'unknown' };

  const check = await load(source);

  return check.state === 'broken' && (await isConnectionToBlame(source))
    ? { state: 'unknown' }
    : check;
};
