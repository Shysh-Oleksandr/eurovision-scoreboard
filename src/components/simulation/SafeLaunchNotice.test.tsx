import { readFileSync } from 'fs';
import path from 'path';

import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, render, screen } from '@testing-library/react';

import SafeLaunchNotice from './SafeLaunchNotice';

import { SUPPORTED_LOCALES } from '@/i18n/catalog';
import { useSafeLaunchStore } from '@/native/safeLaunch';
import { useCountriesStore } from '@/state/countriesStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

vi.mock('@/native/splash', () => ({ hideSplashWhenPainted: vi.fn() }));

const readMessages = (locale: string) =>
  JSON.parse(
    readFileSync(
      path.join(__dirname, '..', '..', '..', 'messages', `${locale}.json`),
      'utf8',
    ),
  );

const show = (locale = 'en') =>
  render(
    <NextIntlClientProvider locale={locale} messages={readMessages(locale)}>
      <SafeLaunchNotice />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
  useSafeLaunchStore.setState({ mode: 'off', reason: null });
});

describe('SafeLaunchNotice', () => {
  it.each(SUPPORTED_LOCALES)('has its %s text', (locale) => {
    const { safeLaunch } = readMessages(locale).simulation;

    expect(Object.keys(safeLaunch).sort()).toEqual([
      'body',
      'continue',
      'openSetup',
      'title',
    ]);
    show(locale);
    expect(screen.getByRole('heading').textContent).toBe(safeLaunch.title);
  });

  it('mounts the board in lite mode on Continue', () => {
    useSafeLaunchStore.setState({ mode: 'held', reason: 'relaunch' });
    show();

    act(() =>
      screen.getByRole('button', { name: 'Continue the show' }).click(),
    );
    expect(useSafeLaunchStore.getState().mode).toBe('lite');
  });

  it('opens the setup, and takes a new stage started there as a yes', () => {
    useSafeLaunchStore.setState({ mode: 'held', reason: 'stage-entry' });
    show();

    act(() => screen.getByRole('button', { name: 'Open setup' }).click());
    expect(useCountriesStore.getState().eventSetupModalOpen).toBe(true);
    expect(useSafeLaunchStore.getState().mode).toBe('held');

    act(() => useScoreboardStore.setState({ currentStageId: 'another-stage' }));
    expect(useSafeLaunchStore.getState().mode).toBe('lite');
  });
});
