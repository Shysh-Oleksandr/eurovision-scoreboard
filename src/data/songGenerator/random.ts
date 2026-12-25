/** The song generator's small helpers around a seeded `() => number`. */

export type Random = () => number;

export const pick = <T>(random: Random, list: readonly T[]): T =>
  list[Math.floor(random() * list.length)];

export const pickWeighted = <T>(
  random: Random,
  entries: ReadonlyArray<readonly [T, number]>,
): T => {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;

  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll < 0) return value;
  }

  return entries[entries.length - 1][0];
};

/** "Mon âme": the first letter in capitals, the rest as written. */
export const sentenceCase = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);
