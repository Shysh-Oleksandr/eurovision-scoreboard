import { NextIntlClientProvider } from 'next-intl';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import messages from '../../../messages/en.json';

import SignInDialog from './SignInDialog';

import { requestEmailCode } from '@/api/emailSignIn';
import {
  openEmailSignIn,
  openSignIn,
  useSignInStore,
} from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { Profile } from '@/types/profile';

vi.mock('@/api/emailSignIn', async (load) => ({
  ...(await load<typeof import('@/api/emailSignIn')>()),
  requestEmailCode: vi.fn(async () => ({ resendAfter: 60, expiresIn: 600 })),
}));

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const show = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <SignInDialog />
    </NextIntlClientProvider>,
  );

const title = () => screen.getByRole('heading').textContent;
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

describe('SignInDialog', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    localStorage.clear();
    useAuthStore.setState({ user: null });
    useSignInStore.setState({ isOpen: false });
  });
  afterEach(cleanup);

  it('says what the fan was about to do', () => {
    show();
    act(() => openSignIn('contest'));

    expect(title()).toBe('Sign in to save your contest');
    expect(
      screen.getByRole('button', { name: 'Continue with Google' }),
    ).toBeTruthy();
  });

  it('goes to the email step and back in the same dialog', () => {
    show();
    act(() => openSignIn());
    press('Continue with email');

    expect(title()).toBe('Sign in with email');
    expect(document.activeElement).toBe(screen.getByLabelText('Email address'));

    press('Back');
    expect(title()).toBe('Sign in');
  });

  it('starts at the address from the buttons on a screen, without Back', () => {
    show();
    act(() => openEmailSignIn());

    expect(title()).toBe('Sign in with email');
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('resumes at the code while one is on its way', async () => {
    show();
    act(() => openSignIn());
    press('Continue with email');
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'fan@example.com' },
    });
    press('Send code');
    await waitFor(() => expect(title()).toBe('Check your email'));
    expect(requestEmailCode).toHaveBeenCalledTimes(1);

    act(() => useSignInStore.getState().close());
    act(() => openSignIn());
    expect(title()).toBe('Sign in');
    press('Continue with email');
    expect(title()).toBe('Check your email');
    expect(requestEmailCode).toHaveBeenCalledTimes(1);
  });

  it('closes once signed in', () => {
    show();
    act(() => openSignIn('follow'));
    act(() => useAuthStore.setState({ user: { _id: '1' } as Profile }));

    expect(useSignInStore.getState().isOpen).toBe(false);
  });
});
