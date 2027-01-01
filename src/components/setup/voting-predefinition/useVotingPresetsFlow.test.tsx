import { NextIntlClientProvider } from 'next-intl';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import messages from '../../../../messages/en.json';

import { useVotingPresetsFlow } from './useVotingPresetsFlow';

import { EventStage, StageVotingMode, VotingCountry } from '@/models';
import type { StageVotes } from '@/state/scoreboard/types';
import { useVotingPresetsStore } from '@/state/votingPresetsStore';

/* Presets (docs/voting-predefinition.md §7): one list, and a rename that leaves the votes alone. */

const pointsSystem = [
  { id: 0, value: 12, showDouzePoints: true },
  { id: 1, value: 10, showDouzePoints: false },
];
const countries = ['A', 'B', 'C'].map((code) => ({ code, name: code }));
const stage = {
  id: 'GF',
  name: 'Grand Final',
  votingMode: StageVotingMode.JURY_ONLY,
  countries,
} as unknown as EventStage;
const vote = (countryCode: string, id: number) => ({
  countryCode,
  points: pointsSystem[id].value,
  pointsId: id,
  showDouzePointsAnimation: id === 0,
});
const votes: Partial<StageVotes> = {
  jury: { A: [vote('B', 0), vote('C', 1)] },
};

const setup = (onScreen: Partial<StageVotes> | null = votes) => {
  const onLoadVotes = vi.fn();
  const onLoadTotals = vi.fn();
  const { result } = renderHook(
    () =>
      useVotingPresetsFlow({
        stage,
        contestName: 'Eurovision',
        contestYear: '2026',
        votingCountries: countries as unknown as VotingCountry[],
        pointsSystem,
        votes: onScreen,
        getTotals: () => ({
          rows: { A: { jury: 0 }, B: { jury: 12 }, C: { jury: 10 } },
          typed: { B: { jury: 12 } },
        }),
        onLoadVotes,
        onLoadTotals,
      }),
    {
      wrapper: ({ children }) => (
        <NextIntlClientProvider locale="en" messages={messages}>
          {children}
        </NextIntlClientProvider>
      ),
    },
  );

  return { result, onLoadVotes, onLoadTotals };
};

const save = (
  { result }: ReturnType<typeof setup>,
  kind: 'detailed' | 'totals',
  name: string,
) => {
  act(() => result.current.openSave(kind));
  act(() => result.current.nameProps.onConfirm(name));
};

beforeEach(() => {
  useVotingPresetsStore.setState({ detailedPresets: [], totalsPresets: [] });
});

describe('voting presets', () => {
  it('renames without touching the saved votes', () => {
    save(setup(), 'detailed', 'Mine');

    const [saved] = useVotingPresetsStore.getState().detailedPresets;
    // Other votes are on screen now.
    const { result } = setup({ jury: { A: [vote('C', 0)] } });

    act(() => result.current.listProps.onRename(saved));
    act(() => result.current.nameProps.onConfirm('Yours'));

    const [renamed] = useVotingPresetsStore.getState().detailedPresets;

    expect(renamed.name).toBe('Yours');
    expect(renamed.payload).toEqual(saved.payload);
  });

  it('replaces a preset saved under the same name', () => {
    const flow = setup();

    save(flow, 'detailed', 'Mine');
    act(() => flow.result.current.openSave('detailed'));
    expect(flow.result.current.nameProps.takenNames).toEqual(['Mine']);
    act(() => flow.result.current.nameProps.onConfirm('Mine'));

    expect(useVotingPresetsStore.getState().detailedPresets).toHaveLength(1);
  });

  it("loads votes for the stage's own voters", () => {
    const flow = setup();

    save(flow, 'detailed', 'Mine');
    act(() =>
      flow.result.current.listProps.onLoad(
        useVotingPresetsStore.getState().detailedPresets[0],
      ),
    );

    expect(flow.onLoadVotes).toHaveBeenCalledWith(votes, 'Mine');
  });

  it('remembers which totals were typed', () => {
    const flow = setup();

    save(flow, 'totals', 'Mine');

    const [preset] = useVotingPresetsStore.getState().totalsPresets;

    act(() => flow.result.current.listProps.onLoad(preset));
    expect(flow.onLoadTotals).toHaveBeenCalledWith(
      { A: { jury: 0 }, B: { jury: 12 }, C: { jury: 10 } },
      { B: { jury: 12 } },
      'Mine',
    );

    // One saved before typed numbers were kept: all of them count as typed.
    const payload = { ...preset.payload, typed: undefined };

    act(() => flow.result.current.listProps.onLoad({ ...preset, payload }));
    expect(flow.onLoadTotals).toHaveBeenLastCalledWith(
      preset.payload.rows,
      preset.payload.rows,
      'Mine',
    );
  });
});
