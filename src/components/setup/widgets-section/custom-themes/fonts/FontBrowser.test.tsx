import { NextIntlClientProvider } from 'next-intl';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import messages from '../../../../../../messages/en.json';

import FontBrowser from './FontBrowser';
import { builtinSelection } from './fontSelection';

import type { Font } from '@/types/font';

const state = vi.hoisted(() => ({
  user: null as { _id: string } | null,
  mine: [] as unknown[],
  community: [] as unknown[],
}));

vi.mock('@/state/useAuthStore', () => ({
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: state.user }),
}));
vi.mock('@/components/common/SignInButtons', () => ({
  default: () => <button type="button">Sign in with Google</button>,
}));
vi.mock('@/api/fonts', async (original) => {
  const ready = { status: 'success', fetchStatus: 'idle', refetch: vi.fn() };

  return {
    ...(await original<object>()),
    useMyFontsQuery: ({ enabled }: { enabled?: boolean }) => ({
      ...ready,
      data: enabled
        ? { fonts: state.mine, total: state.mine.length }
        : undefined,
    }),
    usePublicFontsQuery: () => ({
      ...ready,
      data: {
        pages: [{ fonts: state.community, total: state.community.length }],
      },
      hasNextPage: false,
      isPlaceholderData: false,
    }),
    useUpdateFontMutation: () => ({ mutateAsync: vi.fn() }),
    useDeleteFontMutation: () => ({ mutateAsync: vi.fn() }),
  };
});

const font = (_id: string, name: string, extra: Partial<Font> = {}): Font => ({
  _id,
  name,
  userId: 'someone',
  isPublic: true,
  isVariable: false,
  faces: [
    {
      weight: 700,
      weightRange: [400, 700],
      url: `https://cdn/${_id}.woff2`,
      format: 'woff2',
      isVariable: false,
      sha256: _id,
      bytes: 1,
    },
  ],
  forksCount: 0,
  createdAt: '',
  updatedAt: '',
  ...extra,
});

const show = (
  props: Partial<React.ComponentProps<typeof FontBrowser>> = {},
) => {
  const onPick = vi.fn();

  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <FontBrowser
        value={builtinSelection('gotham')}
        onPick={onPick}
        onEdit={vi.fn()}
        onUpload={vi.fn()}
        onFontChanged={vi.fn()}
        onFontDeleted={vi.fn()}
        {...props}
      />
    </NextIntlClientProvider>,
  );

  return onPick;
};

describe('FontBrowser', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}

        disconnect() {}
      },
    );
    Element.prototype.scrollIntoView = vi.fn();
    state.user = { _id: 'me' };
    state.mine = [];
    state.community = [];
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('opens on Built-in signed out, and asks to sign in for Yours', () => {
    state.user = null;
    show();
    expect(screen.getByRole('radio', { name: /^Gotham/ })).toBeChecked();

    fireEvent.click(screen.getByRole('tab', { name: 'Yours' }));
    expect(screen.getByText('Sign in with Google')).toBeInTheDocument();
  });

  it('opens on Yours for whoever has fonts', () => {
    state.mine = [font('a', 'Array', { userId: 'me', usedByThemesCount: 1 })];
    show();
    expect(
      screen.getByRole('radio', {
        name: 'Array. Bold. Used by 1 theme. In Community',
      }),
    ).toBeInTheDocument();
  });

  it('says who shared a Community font and hands it over as someone else’s', () => {
    const many = font('p', 'Singing Sans', {
      sharedByCount: 41,
      forksCount: 329,
    });

    state.community = [many];

    const onPick = show();

    fireEvent.click(screen.getByRole('tab', { name: /Community/ }));
    fireEvent.click(
      screen.getByRole('radio', {
        name: 'Singing Sans. Shared by 41 fans, added 329 times',
      }),
    );
    expect(onPick).toHaveBeenCalledWith(
      expect.objectContaining({ font: expect.objectContaining({ _id: 'p' }) }),
      many,
    );
  });

  it('picks your own copy of a Community font you already have', () => {
    state.mine = [font('mine', 'My Sans', { userId: 'me' })];
    state.community = [font('p', 'Singing Sans', { mineId: 'mine' })];

    const onPick = show();

    fireEvent.click(screen.getByRole('tab', { name: /Community/ }));
    fireEvent.click(screen.getByRole('radio', { name: /^Singing Sans/ }));
    expect(onPick.mock.calls[0]).toEqual([
      expect.objectContaining({
        font: expect.objectContaining({ _id: 'mine', name: 'My Sans' }),
      }),
    ]);
  });

  it('searches all three places, with one pick among them', () => {
    const mine = font('mine', 'Neulis Neue', { userId: 'me' });

    state.mine = [mine, font('b', 'Array', { userId: 'me' })];
    state.community = [font('p', 'Neulis Neue', { mineId: 'mine' })];
    show({ value: { kind: 'custom', font: mine } });
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'neulis' },
    });

    const list = screen.getByRole('radiogroup');

    expect(
      within(list)
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toEqual(expect.arrayContaining(['Yours1', 'Built-in1']));
    expect(within(list).getAllByRole('radio')).toHaveLength(3);
    expect(
      within(list)
        .getAllByRole('radio')
        .filter((r) => r.getAttribute('aria-checked') === 'true'),
    ).toHaveLength(1);
  });

  it('moves the pick with the arrow keys', () => {
    const onPick = show();
    const gotham = screen.getByRole('radio', { name: /^Gotham/ });

    expect(gotham).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(gotham, { key: 'ArrowDown' });
    expect(onPick).toHaveBeenCalledWith(builtinSelection('zodiak'));
  });
});
