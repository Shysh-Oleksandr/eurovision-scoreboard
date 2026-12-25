import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useQualificationStatus } from './useQualificationStatus';

import { Country, EventStage, StageVotingMode } from '@/models';
import { useScoreboardStore } from '@/state/scoreboardStore';

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));

/*
 * A stage that sends nobody on is a final, whatever its id: a national
 * final's last stage is `F` (or `SF` for a superfinal), and its entries
 * mustn't read as non-qualified once it's over.
 */

const entry = (code: string, qualifiedFrom: string[] = []): Country =>
  ({
    code,
    name: code,
    juryPoints: 0,
    televotePoints: 0,
    points: 0,
    lastReceivedPoints: null,
    qualifiedFromStageIds: qualifiedFrom,
  } as unknown as Country);

const stage = (id: string, countries: Country[], extra = {}): EventStage =>
  ({
    id,
    name: id,
    order: 0,
    votingMode: StageVotingMode.JURY_AND_TELEVOTE,
    countries,
    isOver: true,
    isJuryVoting: false,
    ...extra,
  } as unknown as EventStage);

const status = (country: Country) =>
  renderHook(() => useQualificationStatus(country, true)).result.current;

afterEach(() => {
  useScoreboardStore.setState({ eventStages: [], currentStageId: null });
});

describe('useQualificationStatus', () => {
  it("doesn't grey out a finished national final's entries", () => {
    const a = entry('custom-nf-a');

    useScoreboardStore.setState({
      eventStages: [stage('F', [a, entry('custom-nf-b')])],
      currentStageId: 'F',
      viewedStageId: null,
    });

    expect(status(a).shouldShowAsNonQualified).toBe(false);
  });

  it('still greys out who stayed behind in a stage that sends entries on', () => {
    const out = entry('custom-nf-c');

    useScoreboardStore.setState({
      eventStages: [
        stage('WC', [entry('custom-nf-d', ['WC']), out], {
          qualifiesTo: [{ targetStageId: 'F', amount: 1 }],
        }),
      ],
      currentStageId: 'WC',
      viewedStageId: null,
    });

    expect(status(out).shouldShowAsNonQualified).toBe(true);
  });
});
