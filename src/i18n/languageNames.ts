import type { SupportedLocale } from './catalog';

/** Every language of the app, called what it calls itself. */
export const LANGUAGE_NAMES: Readonly<Record<SupportedLocale, string>> = {
  en: 'English',
  fr: 'Français',
  es: 'Español',
  it: 'Italiano',
  de: 'Deutsch',
  gr: 'Ελληνικά',
  uk: 'Українська',
  pl: 'Polski',
  pt: 'Português',
};
