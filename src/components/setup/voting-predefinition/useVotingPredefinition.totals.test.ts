import { beforeEach, describe, expect, it } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useVotingPredefinition } from './useVotingPredefinition';

import { EventStage, StageVotingMode, StageVotingType } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

/*
 * Totals, Rank and Undo on the shared votes (docs/voting-predefinition.md
 * §3.2, §3.3, §5).
 */

const codes = Array.from({ length: 14 }, (_, i) => `C${i + 1}`);
const countries = codes.map((code) => ({ code, name: code, flag: '' }));
const stage = {
  id: 'GF',
  name: 'Grand Final',
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries,
} as unknown as EventStage;

const render = () => renderHook(() => useVotingPredefinition({ stage })).result;

beforeEach(() => {
  useGeneralStore.setState((s) => ({
    settings: {
      ...s.settings,
      splitPointsSystem: false,
      allowMultiplePointsToSameEntry: false,
    },
  }));
  useCountriesStore.setState({
    configuredEventStages: [{ ...stage, votingCountries: countries }],
  });
});

describe('typed totals', () => {
  it('make a complete show from the first number on', () => {
    const result = render();

    act(() => result.current.setTotal('C1', 'jury', 120));

    expect(result.current.getChannelTotals().jury?.C1).toBe(120);
    expect(result.current.getProgress()).toEqual({
      total: 14,
      complete: 14,
      missing: [],
    });
  });

  it('bring the votes back when every number is cleared', () => {
    const result = render();

    act(() => result.current.randomizeAll());

    const before = result.current.votes;

    act(() => result.current.setTotal('C1', 'jury', 5));
    act(() => result.current.setTotal('C2', 'televote', 99));
    expect(result.current.votes).not.toBe(before);
    act(() => result.current.setTotal('C1', 'jury', undefined));
    act(() => result.current.setTotal('C2', 'televote', undefined));

    expect(result.current.votes).toBe(before);
  });

  it('are forgotten once the votes change somewhere else', () => {
    const result = render();

    act(() => result.current.setTotal('C1', 'jury', 120));
    expect(result.current.typedTotals).toEqual({ C1: { jury: 120 } });

    act(() => result.current.setSelectedType(StageVotingType.JURY));
    act(() => {
      const [given] = result.current.votes!.jury!.C2;

      result.current.clearCellPoints(given.countryCode, 'C2');
    });

    expect(result.current.typedTotals).toEqual({});
  });

  it('stay typed when the others are drawn again', () => {
    const result = render();

    act(() => result.current.setTotal('C1', 'jury', 120));
    act(() => result.current.redrawTotals());

    expect(result.current.typedTotals).toEqual({ C1: { jury: 120 } });
    expect(result.current.getChannelTotals().jury?.C1).toBe(120);
  });

  it('come back from a preset as they were', () => {
    const result = render();

    act(() => result.current.setTotal('C1', 'jury', 120));

    const { jury, televote } = result.current.getChannelTotals();
    const rows = Object.fromEntries(
      codes.map((code) => [
        code,
        { jury: jury![code], televote: televote![code] },
      ]),
    );

    act(() => result.current.resetVotes());
    act(() => result.current.loadTotals(rows, { C1: { jury: 120 } }));

    expect(result.current.getChannelTotals()).toEqual({ jury, televote });
    expect(result.current.typedTotals).toEqual({ C1: { jury: 120 } });
  });
});

describe('a ranking', () => {
  it('starts as the running order and makes no votes by itself', () => {
    const result = render();

    expect(result.current.getRankOrder()).toEqual(codes);
    expect(result.current.getRankTotals()).toBeNull();
    expect(result.current.votes).toBeNull();
  });

  it('gives votes that finish in its order', () => {
    const result = render();
    const order = [...codes].reverse();

    act(() => result.current.rankInOrder(order));

    const totals = result.current.getRankTotals()!;

    expect(result.current.getRankOrder()).toEqual(order);
    order.slice(1).forEach((code, i) => {
      expect(totals[order[i]]).toBeGreaterThanOrEqual(totals[code]);
    });
  });
});

describe('undo', () => {
  const change = (
    result: ReturnType<typeof render>,
    message: string,
    run: () => void,
    key?: string,
  ) =>
    act(() => {
      const before = result.current.takeSnapshot();

      run();
      result.current.noteChange(message, before, key);
    });

  it('goes back one change at a time, with typing one number as one', () => {
    const result = render();

    change(result, 'random', () => result.current.randomizeAll());
    const random = result.current.votes;

    [1, 12, 120].forEach((value) =>
      change(
        result,
        `C1: ${value}`,
        () => result.current.setTotal('C1', 'jury', value),
        'C1',
      ),
    );

    expect(result.current.lastChange).toBe('C1: 120');
    act(() => result.current.undoChange());
    expect(result.current.votes).toBe(random);
    expect(result.current.lastChange).toBe('random');
    act(() => result.current.undoChange());
    expect(result.current.votes).toBeNull();
    expect(result.current.lastChange).toBeNull();
  });

  it('ends at a change made by hand', () => {
    const result = render();

    change(result, 'random', () => result.current.randomizeAll());
    act(() => result.current.setSelectedType(StageVotingType.JURY));
    act(() => {
      const [given] = result.current.votes!.jury!.C2;

      result.current.clearCellPoints(given.countryCode, 'C2');
    });

    expect(result.current.lastChange).toBeNull();
  });
});
