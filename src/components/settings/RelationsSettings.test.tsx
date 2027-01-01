import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import messages from '../../../messages/en.json';

import RelationsSettings from './RelationsSettings';

import { useGeneralStore } from '@/state/generalStore';
import { DEFAULT_DIASPORA_SETTINGS } from '@/state/scoreboard/diaspora';
import { useSignInStore } from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';

const diaspora = () => useGeneralStore.getState().settings.diaspora;
const participants = [
  ['GR', 'Greece'],
  ['CY', 'Cyprus'],
  ['AL', 'Albania'],
  ['SE', 'Sweden'],
].map(([code, name]) => ({ code, name }));

const open = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <RelationsSettings participants={participants} />
    </NextIntlClientProvider>,
  );
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));
const drag = (name: RegExp, value: number) => {
  const slider = screen.getByRole('slider', { name });

  fireEvent.change(slider, { target: { value: `${value}` } });
  fireEvent.pointerUp(slider);
};

describe('RelationsSettings', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    useGeneralStore.getState().setDiaspora({ ...DEFAULT_DIASPORA_SETTINGS });
    useAuthStore.setState({ user: null });
    useSignInStore.setState({ isOpen: false, reason: null });
  });

  afterEach(cleanup);

  it('opens on a country’s friends and rivals and writes nothing', () => {
    open();

    expect(
      screen.getByRole('button', {
        name: 'Greece gives Cyprus: Much more +100',
      }),
    ).toBeTruthy();
    // Nobody from outside the contest hides: San Marino gives Greece points.
    expect(screen.getByText(/^Not in /)).toBeTruthy();
    expect(diaspora()).toEqual(DEFAULT_DIASPORA_SETTINGS);
  });

  it('changes both ways at once, then one way, then back', () => {
    open();
    press(/^Greece gives Cyprus/);
    drag(/^Greece gives Cyprus/, 20);
    expect(diaspora().overrides).toEqual([
      { from: 'GR', to: 'CY', affinity: 20 },
      { from: 'CY', to: 'GR', affinity: 20 },
    ]);

    fireEvent.click(screen.getByLabelText('Same both ways'));
    drag(/^Greece gives Cyprus/, 0);
    expect(diaspora().overrides).toEqual([
      { from: 'GR', to: 'CY', affinity: 0 },
      { from: 'CY', to: 'GR', affinity: 20 },
    ]);
    expect(screen.getByText('You changed 2 votes.')).toBeTruthy();

    press('Back to +100');
    expect(diaspora().overrides).toEqual([]);
  });

  it('saves a change that was still waiting when the row closes', () => {
    open();
    press(/^Greece gives Cyprus/);
    fireEvent.change(screen.getByRole('slider', { name: /^Cyprus gives/ }), {
      target: { value: '-40' },
    });
    press(/^Greece gives Cyprus/);
    expect(diaspora().overrides).toContainEqual({
      from: 'CY',
      to: 'GR',
      affinity: -40,
    });
  });

  it('lists the changes, puts the defaults back and undoes that', () => {
    const overrides = [{ from: 'SE', to: 'AL', affinity: 90 }];

    useGeneralStore.getState().setDiaspora({ overrides, strength: 100 });
    open();
    press('Show');
    const row = screen.getByText('Sweden gives Albania').closest('[role=row]')!;

    expect(within(row as HTMLElement).getByText('No effect')).toBeTruthy();
    press('Back to the defaults');
    expect(diaspora()).toEqual(DEFAULT_DIASPORA_SETTINGS);
    press('Undo');
    expect(diaspora()).toEqual({
      ...DEFAULT_DIASPORA_SETTINGS,
      overrides,
      strength: 100,
    });
  });

  it('turns off without losing anything', () => {
    open();
    fireEvent.click(screen.getByRole('switch', { name: /Friends and rivals/ }));
    expect(diaspora()).toEqual({
      ...DEFAULT_DIASPORA_SETTINGS,
      enabled: false,
    });
  });

  it('switches a built-in bloc and asks to sign in for a new one', () => {
    open();
    fireEvent.click(screen.getByRole('radio', { name: 'Blocs' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Baltics' }));
    expect(diaspora().enabledGroupIds).not.toContain('baltic');
    expect(diaspora().enabledGroupIds).toHaveLength(7);

    press('New bloc');
    expect(useSignInStore.getState()).toMatchObject({
      isOpen: true,
      reason: 'bloc',
    });
  });

  it('keeps a pair changed in an own bloc inside that bloc', () => {
    useGeneralStore.getState().setDiaspora({
      customGroups: [
        {
          id: 'mine',
          name: 'Ours',
          memberCodes: ['SE', 'AL'],
          base: 55,
          enabled: true,
          pairs: [],
        },
      ],
    });
    open();
    fireEvent.click(screen.getByRole('radio', { name: 'Blocs' }));
    fireEvent.click(screen.getByRole('button', { name: /^Ours/ }));
    press(/^Sweden gives Albania/);
    fireEvent.click(screen.getByLabelText('Same both ways'));
    drag(/^Sweden gives Albania/, -10);

    expect(diaspora().overrides).toEqual([]);
    expect(diaspora().customGroups[0].pairs).toEqual([
      { from: 'SE', to: 'AL', affinity: -10 },
    ]);
  });
});
