const EMPTY: never[] = [];

/**
 * A list query's `select`: `[]` for a null list. `data = []` only covers
 * undefined, and a null from the API or the saved copy of the account's lists
 * crashed the setup hub (2026-12-30). The same empty list every time, so
 * memos that depend on it keep their value.
 */
export const orEmpty = <T>(list: T[] | null | undefined): T[] => list ?? EMPTY;
