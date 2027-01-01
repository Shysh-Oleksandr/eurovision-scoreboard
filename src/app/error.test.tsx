import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import messages from '../../messages/en.json';

import ErrorPage from './error';

import { api } from '@/api/client';
import { useScoreboardStore } from '@/state/scoreboardStore';

const crash = new Error('Boom');

const show = (error = crash) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages as never}>
      <ErrorPage error={error} />
    </NextIntlClientProvider>,
  );

const button = (name: string) => screen.getByRole('button', { name });

describe('the error page', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(api, 'post').mockResolvedValue({} as never);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('reports the crash once per device', () => {
    show().unmount();
    show();

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith(
      '/errors',
      expect.objectContaining({
        message: 'Boom',
        stack: crash.stack,
        generalInfo: expect.objectContaining({ pointsSystem: 'Default' }),
        scoreboardInfo: expect.objectContaining({ eventStages: [] }),
      }),
    );
  });

  it('shows up and reports with a store that throws', () => {
    vi.spyOn(useScoreboardStore, 'getState').mockImplementation(() => {
      throw new Error('bad state');
    });
    show();

    expect(button('Reload')).toBeTruthy();
    expect(api.post).toHaveBeenCalledWith(
      '/errors',
      expect.objectContaining({
        scoreboardInfo: { unreadable: 'Error: bad state' },
      }),
    );
  });

  it('shows up when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    show();

    expect(button('Reload')).toBeTruthy();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('asks before a reset, and keeps everything when told to', () => {
    localStorage.setItem('mine', '1');
    show();
    fireEvent.click(button('Reset the app'));

    expect(localStorage.getItem('mine')).toBe('1');
    expect(document.activeElement).toBe(button('Keep everything'));

    fireEvent.click(button('Keep everything'));
    expect(button('Reload')).toBeTruthy();
    expect(localStorage.getItem('mine')).toBe('1');
  });

  it('clears the device on the second press', () => {
    localStorage.setItem('mine', '1');
    show();
    fireEvent.click(button('Reset the app'));
    fireEvent.click(button('Reset the app'));

    expect(localStorage.getItem('mine')).toBeNull();
  });
});
