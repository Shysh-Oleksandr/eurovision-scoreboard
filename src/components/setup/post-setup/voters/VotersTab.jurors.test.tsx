import { readFileSync } from 'fs';
import path from 'path';

import { NextIntlClientProvider } from 'next-intl';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import {
  PostSetupFormContext,
  type PostSetupStageForm,
} from '../hooks/usePostSetupStageForm';

import VotersTab from './VotersTab';

import {
  type EventStage,
  type Juror,
  StageVotingMode,
  type VoterChannels,
  type VotingCountry,
} from '@/models';
import { useCountriesStore } from '@/state/countriesStore';

/*
 * Jurors in the voters tab (docs/jurors.md, issue 05): the pool's Jurors
 * group with New juror, Edit juror, Remove from the contest with Undo,
 * Set voters keeping jurors, and nothing on a Televote only stage.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));

const messages = JSON.parse(
  readFileSync(path.join(process.cwd(), 'messages', 'en.json'), 'utf8'),
);
const ss = messages.setup.stageSetup;
const dialog = messages.setup.jurorDialog;

class NoopResizeObserver {
  observe() {}

  unobserve() {}

  disconnect() {}
}

const makeForm = (
  voters: VotingCountry[],
  channels?: VoterChannels,
): PostSetupStageForm => {
  let value = voters;
  let voterChannels = channels;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  return {
    getVotingCountries: () => value,
    setVotingCountries: (next) => {
      value = next;
      notify();
    },
    getVoterChannels: () => voterChannels,
    setVoterChannels: (next) => {
      voterChannels = next;
      notify();
    },
    subscribe: (listener) => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
  };
};

const JURORS: Juror[] = [
  { code: 'juror-1', name: 'Juror 1' },
  { code: 'juror-2', name: 'Greek jury' },
];

const entry = (code: string) => ({
  code,
  name: code,
  juryPoints: 0,
  televotePoints: 0,
  points: 0,
  lastReceivedPoints: null,
});

const stageOf = (votingMode: StageVotingMode): EventStage => ({
  id: 'F',
  name: 'Final',
  order: 0,
  votingMode,
  countries: [entry('custom-a'), entry('custom-b')],
  isOver: false,
  isJuryVoting: true,
});

const renderTab = (
  form: PostSetupStageForm,
  votingMode = StageVotingMode.JURY_AND_TELEVOTE,
) => {
  const stage = stageOf(votingMode);

  useCountriesStore.setState({ configuredEventStages: [stage] });

  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <PostSetupFormContext.Provider value={form}>
        <VotersTab stage={stage} votingMode={votingMode} onTouch={vi.fn()} />
      </PostSetupFormContext.Provider>
    </NextIntlClientProvider>,
  );
};

const codes = (form: PostSetupStageForm) =>
  form.getVotingCountries().map((v) => v.code);

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', NoopResizeObserver);
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
      } as unknown as MediaQueryList),
  );
  useCountriesStore.setState({
    jurors: JURORS,
    eventAssignments: {},
    allCountriesForYear: [],
  });
});

afterEach(cleanup);

describe('jurors in the voters tab', () => {
  it('offers the contest’s jurors first, and New juror adds one to the contest and the stage', () => {
    const form = makeForm([{ code: 'juror-1', name: 'Juror 1' }]);

    renderTab(form);
    const pool = screen.getByRole('complementary');

    // Juror 1 votes already; Greek jury waits in the pool.
    expect(
      within(pool).getByRole('button', { name: 'Add Greek jury' }),
    ).toBeTruthy();
    expect(
      within(pool).queryByRole('button', { name: 'Add Juror 1' }),
    ).toBeNull();

    fireEvent.click(within(pool).getByRole('button', { name: ss.newJuror }));

    expect(useCountriesStore.getState().jurors.map((j) => j.code)).toEqual([
      'juror-1',
      'juror-2',
      'juror-3',
    ]);
    expect(codes(form)).toEqual(['juror-1', 'juror-3']);
    expect(form.getVotingCountries()[1].name).toBe('Juror 3');
  });

  it('edits a juror everywhere, the form’s copy too', () => {
    const form = makeForm([{ code: 'juror-2', name: 'Greek jury' }]);

    renderTab(form);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Greek jury' }));
    fireEvent.change(screen.getByLabelText(messages.common.name), {
      target: { value: 'Hellenic jury' },
    });
    fireEvent.click(screen.getByRole('button', { name: messages.common.save }));

    expect(useCountriesStore.getState().jurors[1].name).toBe('Hellenic jury');
    expect(form.getVotingCountries()[0]).toEqual({
      code: 'juror-2',
      name: 'Hellenic jury',
    });
  });

  it('removes a juror from the contest, with Undo', () => {
    const form = makeForm([
      { code: 'juror-1', name: 'Juror 1' },
      { code: 'SE', name: 'Sweden' },
    ]);

    renderTab(form);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Juror 1' }));
    fireEvent.click(screen.getByRole('button', { name: dialog.remove }));

    expect(codes(form)).toEqual(['SE']);
    expect(useCountriesStore.getState().jurors.map((j) => j.code)).toEqual([
      'juror-2',
    ]);

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: ss.undo }));
    });
    expect(codes(form)).toEqual(['juror-1', 'SE']);
    expect(useCountriesStore.getState().jurors).toEqual(JURORS);
  });

  it('keeps jurors when Set voters replaces the list, and All jurors keeps the televote', () => {
    const form = makeForm(
      [
        { code: 'juror-1', name: 'Juror 1' },
        { code: 'SE', name: 'Sweden' },
      ],
      { SE: 'televote' },
    );

    renderTab(form);
    fireEvent.click(screen.getByRole('button', { name: ss.setVoters }));
    fireEvent.click(screen.getByText(ss.fillInStage));
    expect(codes(form)).toEqual(['juror-1', 'custom-a', 'custom-b']);

    form.setVotingCountries([{ code: 'SE', name: 'Sweden' }]);
    fireEvent.click(screen.getByRole('button', { name: ss.setVoters }));
    fireEvent.click(screen.getByText(ss.fillJurors));
    expect(codes(form)).toEqual(['juror-1', 'juror-2', 'SE']);
  });

  it('offers no jurors on a Televote only stage, and says the listed ones are paused', () => {
    const form = makeForm([{ code: 'juror-1', name: 'Juror 1' }]);

    renderTab(form, StageVotingMode.TELEVOTE_ONLY);
    const pool = screen.getByRole('complementary');

    expect(
      within(pool).queryByRole('button', { name: ss.newJuror }),
    ).toBeNull();
    expect(screen.getByText(ss.jurorsPaused)).toBeTruthy();
  });
});
