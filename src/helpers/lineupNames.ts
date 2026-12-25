/**
 * A lineup's name without its year ("Melodifestivalen 2026" →
 * "Melodifestivalen"): contests, the picker and the Suggest dialog show the
 * year on their own.
 */
export const lineupNameWithoutYear = (name: string) =>
  name.replace(/\s*\b(19|20)\d{2}\b\s*/g, ' ').trim() || name.trim();
