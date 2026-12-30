/*
 * Running orders from the real show (docs/first-visit.md §1). Pure.
 */

/**
 * A stage in the real show's order, whoever is in it: those that sang in it
 * keep their real places, and the others take the places of those missing,
 * in the order they came (`arrivals`: a surprise qualifier's semi-final
 * place). Whoever is left when the places run out goes last.
 */
export const placeInRealOrder = (
  real: readonly string[],
  entries: readonly string[],
  arrivals: readonly string[] = [],
): string[] => {
  const here = new Set(entries);
  const inShow = new Set(real);
  const newcomers = [
    ...new Set([...arrivals, ...entries].filter((code) => here.has(code))),
  ].filter((code) => !inShow.has(code));
  const placed = real.flatMap((code) => {
    if (here.has(code)) return [code];
    const next = newcomers.shift();

    return next ? [next] : [];
  });

  return [...placed, ...newcomers];
};

/**
 * Whether an order is still the real one: its real entries in their real
 * order, and anything the fan added after them. No order at all counts.
 */
export const isInRealOrder = (
  order: readonly string[] | undefined,
  real: readonly string[],
): boolean => {
  if (!order?.length) return true;

  const place = new Map(real.map((code, i) => [code, i]));
  let last = -1;
  let addedSeen = false;

  return order.every((code) => {
    const at = place.get(code);

    if (at === undefined) {
      addedSeen = true;

      return true;
    }
    if (addedSeen || at < last) return false;
    last = at;

    return true;
  });
};
