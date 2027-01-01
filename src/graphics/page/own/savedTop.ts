import type { DataBinding } from '../../model/design';

/** The order of My top 10, kept on the device for each contest. */

const KEY = 'graphics-my-top-10';
/** The contests kept, the last changed first. */
const MOST = 30;

type Saved = [contest: string, codes: string[]][];

const read = (): Saved => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');

    return Array.isArray(value)
      ? (value as unknown[]).filter(
          (item): item is Saved[number] =>
            Array.isArray(item) &&
            typeof item[0] === 'string' &&
            Array.isArray(item[1]),
        )
      : [];
  } catch {
    return [];
  }
};

const write = (saved: Saved) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved.slice(0, MOST)));
  } catch {
    // Private windows, or no room: the order lasts as long as the page.
  }
};

export const readSavedTop = (contest: string): string[] | null =>
  read().find(([id]) => id === contest)?.[1] ?? null;

export const saveTop = (contest: string, data: DataBinding): void => {
  if (data.source !== 'manual') return;
  write([
    [contest, data.rows.map((row) => row.code)],
    ...read().filter(([id]) => id !== contest),
  ]);
};

export const forgetTop = (contest: string): void =>
  write(read().filter(([id]) => id !== contest));
