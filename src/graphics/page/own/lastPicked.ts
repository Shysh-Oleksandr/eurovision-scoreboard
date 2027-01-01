/** The country a fan picked last in one of our designs, kept on the device. */

const KEY = 'graphics-last-country';

export const readLastPicked = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const rememberPicked = (code: string): void => {
  try {
    localStorage.setItem(KEY, code);
  } catch {
    // Private windows: it opens with the host again.
  }
};
