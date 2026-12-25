import { NextIntlClientProvider } from 'next-intl';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import messages from '../../../../../messages/en.json';

import VotingDataView from './VotingDataView';

import { Country, EventStage, StageVotingMode } from '@/models';
import type { StageVotes, Vote } from '@/state/scoreboard/types';
import {
  buildVoterVotingData,
  VoterVotingData,
} from '@/state/scoreboard/votingData';

const ENTRIES = [
  'SE',
  'FI',
  'NO',
  'DK',
  'IS',
  'EE',
  'LV',
  'LT',
  'PL',
  'DE',
  'FR',
  'IT',
];
const NAMES: Record<string, string> = {
  SE: 'Sweden',
  FI: 'Finland',
  NO: 'Norway',
  DK: 'Denmark',
  IS: 'Iceland',
  EE: 'Estonia',
  LV: 'Latvia',
  LT: 'Lithuania',
  PL: 'Poland',
  DE: 'Germany',
  FR: 'France',
  IT: 'Italy',
  WW: 'Rest of the World',
};
const TOP10 = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

const ballot = (voter: string, shift: number): Vote[] =>
  ENTRIES.filter((code) => code !== voter)
    .map((_, i, all) => all[(i + shift) % all.length])
    .slice(0, 10)
    .map((countryCode, i) => ({
      countryCode,
      points: TOP10[i],
      pointsId: i,
      showDouzePointsAnimation: i === 0,
    }));

const buildStage = (
  mode = StageVotingMode.JURY_AND_TELEVOTE,
): { stage: EventStage; votes: Partial<StageVotes> } => {
  const votes: Partial<StageVotes> = { jury: {}, televote: {} };

  ENTRIES.forEach((voter, i) => {
    votes.jury![voter] = ballot(voter, i);
    votes.televote![voter] = ballot(voter, i + 3);
  });
  votes.televote!.WW = ballot('WW', 5);

  const sum = (ballots: Record<string, Vote[]>, code: string) =>
    Object.values(ballots)
      .flat()
      .filter((v) => v.countryCode === code)
      .reduce((a, v) => a + v.points, 0);
  const countries = ENTRIES.map((code) => {
    const juryPoints = sum(votes.jury!, code);
    const televotePoints = sum(votes.televote!, code);

    return {
      code,
      name: NAMES[code],
      flag: '',
      juryPoints,
      televotePoints,
      points: juryPoints + televotePoints,
      lastReceivedPoints: null,
    } as Country;
  });

  return {
    stage: {
      id: 'GF',
      name: 'Grand Final',
      order: 0,
      votingMode: mode,
      countries,
      runningOrder: ENTRIES,
      isOver: true,
      isJuryVoting: false,
    },
    votes,
  };
};

const countries = new Map(
  Object.entries(NAMES).map(([code, name]) => [code, { code, name, flag: '' }]),
);

const renderView = (
  stage: EventStage,
  data: VoterVotingData,
  realShow = false,
) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <VotingDataView
        stage={stage}
        data={data}
        voter={countries.get(data.voterCode)}
        countries={countries}
        realShow={realShow}
        show="jury"
        onPrevious={() => undefined}
        onNext={() => undefined}
      />
    </NextIntlClientProvider>,
  );

const columnHeaders = () =>
  screen.getAllByRole('columnheader').map((th) => th.textContent ?? '');

describe('VotingDataView', () => {
  afterEach(cleanup);

  it('shows every juror, then the jury and the televote', () => {
    const { stage, votes } = buildStage();
    const data = buildVoterVotingData({
      stage,
      votes,
      voterCode: 'SE',
      jurySize: 5,
    });

    renderView(stage, data);

    const headers = columnHeaders().join('|');

    ['Juror A', 'Juror E', 'Jury', 'Televote'].forEach((label) =>
      expect(headers).toContain(label),
    );
    expect(headers).not.toContain('Juror F');
    // Every song but Sweden's, one row each.
    expect(screen.getAllByRole('rowheader')).toHaveLength(ENTRIES.length - 1);
    expect(screen.getByText(/Each juror ranks every song/)).toBeInTheDocument();
  });

  it('says what a pointed cell means', () => {
    const { stage, votes } = buildStage();
    const data = buildVoterVotingData({
      stage,
      votes,
      voterCode: 'SE',
      jurySize: 5,
    });
    const { container } = renderView(stage, data);
    const [first] = data.rows;
    const cell = container.querySelector(
      `tr[data-code="${first.code}"] td[data-col="j2"]`,
    ) as HTMLElement;

    fireEvent.click(cell);
    expect(
      screen.getByText(new RegExp(`^Juror C put ${NAMES[first.code]} `)),
    ).toBeInTheDocument();
  });

  it('sorts by the jury rank', () => {
    const { stage, votes } = buildStage();
    const data = buildVoterVotingData({
      stage,
      votes,
      voterCode: 'SE',
      jurySize: 5,
    });

    renderView(stage, data);
    fireEvent.click(screen.getAllByRole('button', { name: 'Rank' })[0]);

    const first = screen.getAllByRole('rowheader')[0].textContent ?? '';
    const juryTop = data.rows.find((row) => row.jury?.rank === 1)!.code;

    expect(first).toContain(NAMES[juryTop]);
  });

  it('a televote-only voter shows the televote and says why', () => {
    const { stage, votes } = buildStage();
    const data = buildVoterVotingData({
      stage,
      votes,
      voterCode: 'WW',
      jurySize: 5,
    });

    renderView(stage, data);
    expect(columnHeaders().join('|')).not.toContain('Juror');
    expect(
      screen.getByText('Rest of the World votes with a televote only.'),
    ).toBeInTheDocument();
  });

  it('a televote typed in as totals says so', () => {
    const { stage, votes } = buildStage();
    const typed = {
      ...stage,
      countries: stage.countries.map((c, i) =>
        i === 0 ? { ...c, televotePoints: c.televotePoints + 3 } : c,
      ),
    };
    const data = buildVoterVotingData({
      stage: typed,
      votes,
      voterCode: 'SE',
      jurySize: 5,
    });

    renderView(typed, data);
    expect(
      screen.getByText(/The televote was entered as totals/),
    ).toBeInTheDocument();
    expect(columnHeaders().join('|')).not.toContain('Televote');
  });

  it('a real show drops the jurors and keeps only real ranks', () => {
    const { stage, votes } = buildStage();
    const data = buildVoterVotingData({
      stage,
      votes,
      voterCode: 'SE',
      jurySize: 5,
      realShow: true,
    });

    renderView(stage, data, true);
    expect(columnHeaders().join('|')).not.toContain('Juror');
    expect(screen.getByText(/Only the points are real/)).toBeInTheDocument();
    expect(screen.getAllByText('–').length).toBeGreaterThan(0);
  });
});
