import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import messages from '../../messages/en.json';

import OfficialSoundsNote from './OfficialSoundsNote';
import { closeSoundSuggestion, useSoundSuggestionStore } from './store';

import { useGeneralStore } from '@/state/generalStore';
import { useOfficialSoundsStore } from '@/theme/sound/officialSoundsStore';
import type { SoundCredit } from '@/types/soundSuggestions';

const blocked = vi.hoisted(() => ({ ids: new Set<string>() }));

vi.mock('@/api/blocks', () => ({ useBlockedUserIds: () => blocked.ids }));

const ann = { userId: 'a', username: 'ann' };
const bob = { userId: 'b', username: 'bob' };

const show = (credit?: SoundCredit) => {
  const onLeave = vi.fn();

  useGeneralStore.setState({ themeYear: '2025' });
  useOfficialSoundsStore.setState({
    themes: { '2025': { sounds: {}, credit } },
  });
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <OfficialSoundsNote onLeave={onLeave} />
    </NextIntlClientProvider>,
  );

  return onLeave;
};
const text = () => document.body.textContent;

beforeEach(() => blocked.ids.clear());
afterEach(() => {
  cleanup();
  closeSoundSuggestion();
  useGeneralStore.setState({ selectedProfileUser: null });
});

describe('the credit', () => {
  it.each([
    [{ fans: [ann], others: false }, 'Sounds by @ann'],
    [{ fans: [ann, bob], others: false }, 'Sounds by @ann and @bob'],
    [{ fans: [ann, bob], others: true }, 'Sounds by @ann and other fans'],
    [{ fans: [], others: true }, 'Sounds by fans'],
    [undefined, 'Sounds by fans'],
  ])('names who made the sounds', (credit, expected) => {
    show(credit);
    expect(document.querySelector('p')?.textContent).toBe(expected);
  });

  it('leaves out a fan the viewer has blocked', () => {
    blocked.ids.add('a');
    show({ fans: [ann], others: false });
    expect(text()).not.toContain('ann');
    expect(text()).toContain('Sounds by fans');
  });

  it('opens the profile and leaves the panel', () => {
    const onLeave = show({ fans: [ann], others: false });

    fireEvent.click(screen.getByRole('button', { name: '@ann' }));
    expect(useGeneralStore.getState().selectedProfileUser).toEqual({
      _id: 'a',
      username: 'ann',
    });
    expect(onLeave).toHaveBeenCalled();
  });
});

it('pauses the presentation to suggest sounds', () => {
  show({ fans: [ann], others: false });
  useGeneralStore.getState().setPresentationSettings({ isPresenting: true });
  fireEvent.click(screen.getByRole('button', { name: 'Suggest sounds' }));

  expect(useSoundSuggestionStore.getState().request).toEqual({
    kind: 'show',
    officialId: '2025',
  });
  expect(useGeneralStore.getState().presentationSettings.isPresenting).toBe(
    false,
  );
});
