'use client';
import { Globe } from 'lucide-react';
import React, { useMemo } from 'react';

import {
  BallotChannel,
  EditionFile,
  EditionRound,
  entrySegmentOf,
} from '../editionsData';
import { countryNameIn } from '../names';
import { historyPath } from '../route';

import VotesGrid, { votersFit } from './VotesGrid';

import { getFlagPath } from '@/helpers/getFlagPath';

/** The ballots the grid can show, in the switch's order. */
export const GRID_CHANNELS: BallotChannel[] = ['jury', 'televote', 'total'];

const votersOf = (round: EditionRound, channel: BallotChannel) =>
  Object.keys(round.ballots[channel] ?? {});

/** Whether the whole grid fits `width` (no sideways scrolling). */
export const gridFits = (round: EditionRound, width: number) =>
  votersFit(
    Math.max(
      0,
      ...GRID_CHANNELS.map((channel) => votersOf(round, channel).length),
    ),
    width,
  );

/** An edition's stage as a grid, ordered by the channel's points. */
const EditionGrid: React.FC<{
  edition: EditionFile;
  round: EditionRound;
  channel: BallotChannel;
  entry?: string;
  editionPath: string;
}> = ({ edition, round, channel, entry, editionPath }) => {
  const { year } = edition;
  const ballots = round.ballots[channel] ?? {};
  const voters = useMemo(
    () =>
      votersOf(round, channel).sort((a, b) =>
        countryNameIn(a, year).localeCompare(countryNameIn(b, year)),
      ),
    [round, channel, year],
  );
  const entryById = useMemo(
    () => new Map(edition.entries.map((e) => [e.id, e])),
    [edition],
  );
  const rows = useMemo(() => {
    const pointsOf = (id: string) => {
      const result = round.results.find((r) => r.id === id);

      return channel === 'total' ? result?.points ?? 0 : result?.[channel] ?? 0;
    };
    const sorted = [...round.results]
      .map((result) => ({ result, points: pointsOf(result.id) }))
      .sort(
        (a, b) =>
          b.points - a.points ||
          (a.result.place ?? 99) - (b.result.place ?? 99),
      );

    // Ranks by the channel's points; equal points share one.
    return sorted.map((row, i) => ({
      ...row,
      rank:
        i > 0 && sorted[i - 1].points === row.points
          ? sorted.findIndex((r) => r.points === row.points) + 1
          : i + 1,
    }));
  }, [round, channel]);

  return (
    <VotesGrid
      rows={rows.flatMap(({ result, points, rank }) => {
        const item = entryById.get(result.id);

        if (!item) return [];
        const segment = entrySegmentOf(result.id);

        return [
          {
            code: item.code,
            name: countryNameIn(item.code, year),
            points,
            rank,
            to: historyPath({
              kind: 'edition',
              series: edition.series,
              year,
              entry: segment,
            }),
            selected: entry === segment,
          },
        ];
      })}
      voters={voters.map((voter) => ({
        code: voter,
        name: countryNameIn(voter, year),
        short: voter,
        ...(voter === 'WW'
          ? { mark: <Globe className="size-3.5" aria-hidden /> }
          : {
              mark: (
                <img
                  src={getFlagPath(voter)}
                  alt=""
                  className="h-3.5 w-5 rounded-[2px] object-cover"
                />
              ),
              to: historyPath({ kind: 'country', code: voter }),
            }),
      }))}
      pointsFrom={(voter, code) => ballots[voter]?.[code]}
      replace={!!entry}
      over={editionPath}
    />
  );
};

export default EditionGrid;
