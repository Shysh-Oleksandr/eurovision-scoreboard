/**
 * The letters the built-in fonts lack, found by the same check as for uploaded
 * fonts. Generated: don't edit by hand. After adding a built-in font, run
 * `npm run gen:builtin-font-letters` in douze-points-backend.
 */
import type { FontAlias } from './fontAliases';

import type { FontMissingLetters } from '@/types/font';

export const BUILTIN_FONT_LETTERS: Record<FontAlias, FontMissingLetters> = {
  montserrat: { latin: [], ukrainian: false, greek: true },
  gotham: { latin: [], ukrainian: false, greek: false },
  geist: { latin: ['Š', 'Ł', 'Ğ'], ukrainian: false, greek: true },
  'dm-sans': { latin: ['Š', 'Ł', 'Ğ'], ukrainian: true, greek: true },
  'plus-jakarta-sans': { latin: ['Š', 'Ł', 'Ğ'], ukrainian: true, greek: true },
  unbounded: { latin: ['Š', 'Ł', 'Ğ'], ukrainian: true, greek: true },
  antonio: { latin: ['Š', 'Ł', 'Ğ'], ukrainian: true, greek: true },
  'brygada-1918': { latin: ['Š', 'Ł', 'Ğ'], ukrainian: true, greek: true },
  'cabinet-grotesk': { latin: [], ukrainian: true, greek: true },
  orbitron: { latin: ['Š', 'Ł', 'Ğ'], ukrainian: true, greek: true },
  oxanium: { latin: ['Š', 'Ł', 'Ğ'], ukrainian: true, greek: true },
  satoshi: { latin: [], ukrainian: true, greek: true },
  zodiak: { latin: [], ukrainian: true, greek: true },
  'neulis-cursive': { latin: [], ukrainian: true, greek: true },
};
