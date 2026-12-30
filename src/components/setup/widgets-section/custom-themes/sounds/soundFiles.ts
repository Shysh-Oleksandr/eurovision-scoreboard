/** The backend refuses anything bigger (`THEME_SOUND_MAX_BYTES`). */
export const SOUND_MAX_MB = 5;

const SOUND_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
]);
const SOUND_EXTENSION = /\.(mp3|webm|ogg|wav|m4a|aac)$/i;

export const SOUND_FILE_ACCEPT = [
  ...SOUND_MIMES,
  '.mp3',
  '.webm',
  '.ogg',
  '.wav',
  '.m4a',
].join(',');

/** Why a file can't be used, or null. Some systems name no type at all. */
export const soundFileProblem = (
  file: File,
): 'tooLarge' | 'unsupported' | null => {
  if (file.size > SOUND_MAX_MB * 1024 * 1024) return 'tooLarge';

  const isSound = file.type
    ? SOUND_MIMES.has(file.type)
    : SOUND_EXTENSION.test(file.name);

  return isSound ? null : 'unsupported';
};
