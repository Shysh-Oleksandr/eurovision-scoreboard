import { fetchOfficialLineup } from '@/api/lineupLibrary';
import { Year } from '@/config';
import { SUPPORTED_YEARS } from '@/data/data';
import { applyContestSnapshotToStores } from '@/helpers/contestSnapshot';
import { lineupNameWithoutYear } from '@/helpers/lineupNames';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { applyThemeForContestYear } from '@/theme/syncThemeToContest';
import type { Contest } from '@/types/contest';
import type { ContestSnapshot } from '@/types/contestSnapshot';
import type { OfficialLineup } from '@/types/lineupLibrary';

/**
 * The edition a lineup opens on: its own base year, else its year, else the
 * newest the app has (a 2028 final before the app knows 2028).
 */
const editionYearOf = (lineup: OfficialLineup): Year => {
  const wanted = lineup.setup.baseYear ?? lineup.year;
  const year = SUPPORTED_YEARS.includes(wanted)
    ? wanted
    : Math.max(...SUPPORTED_YEARS);

  return String(year) as Year;
};

/** An official lineup as the saved contest the snapshot loader expects. */
export const officialLineupAsContest = (
  lineup: OfficialLineup,
): { contest: Contest; snapshot: ContestSnapshot } => {
  const contest: Contest = {
    _id: '',
    userId: '',
    name: lineupNameWithoutYear(lineup.name),
    description: '',
    isPublic: false,
    kind: 'real',
    year: lineup.year,
    hostingCountryCode: lineup.countryCode,
    likes: 0,
    saves: 0,
    snapshotId: '',
    createdAt: '',
    updatedAt: '',
    stageNames: lineup.setup.stages.map((stage) => stage.name),
    totalParticipants: lineup.entriesCount,
    grandFinalParticipants: 0,
    customEntriesCount: lineup.customEntriesUsed.length,
    isSimulationStarted: false,
  };
  const snapshot: ContestSnapshot = {
    _id: '',
    contestId: '',
    schemaVersion: 2,
    setup: lineup.setup,
    customEntriesUsed: lineup.customEntriesUsed,
    createdAt: lineup.updatedAt,
    updatedAt: lineup.updatedAt,
  };

  return { contest, snapshot };
};

/**
 * Opens an official lineup from the library as a new, unsaved contest:
 * like picking an edition (any show left, the open contest dropped, that
 * year's theme), then its stages, entries, voters and songs. Saving it
 * makes a contest of the fan's own.
 *
 * Throws when it can't be loaded, before anything has changed.
 */
export async function openOfficialLineup(id: string): Promise<OfficialLineup> {
  const lineup = await fetchOfficialLineup(id);
  const general = useGeneralStore.getState();

  general.setSettings({ contestType: 'esc' });
  await general.setYear(editionYearOf(lineup));
  applyThemeForContestYear();

  const { contest, snapshot } = officialLineupAsContest(lineup);

  await applyContestSnapshotToStores(snapshot, contest, false, {
    generalInfo: true,
    theme: false,
    setup: true,
    simulation: false,
  });
  useScoreboardStore.temporal.getState().clear();

  return lineup;
}
