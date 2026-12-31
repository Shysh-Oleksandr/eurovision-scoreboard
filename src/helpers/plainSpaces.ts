/** Grouped numbers carry no-break spaces the 2026 theme's Gotham draws 25em wide. */
export const plainSpaces = (text: string) =>
  text.replace(/[\u00a0\u202f]/g, ' ');
