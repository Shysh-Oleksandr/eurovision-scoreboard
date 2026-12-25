import { create } from 'zustand';

/** Which of the season's screens is open (none persist). */
type SeasonUiState = {
  board: boolean;
  details: boolean;
  /** The season the delete dialog asks about. */
  deleteSeasonId: string | null;
  /** + National final, with a country picked (Set up on the board). */
  addFinal: { countryCode?: string } | null;
  /** The ask-once dialog before the main contest's first stage. */
  askOnce: { onStart: () => void } | null;
  /** A `?season=` link's season, shown as its card over the hub. */
  sharedSeasonId: string | null;
  /** "Make it yours" on someone's season: Start fresh / Keep their results. */
  copy: { seasonId: string; name: string; username?: string } | null;
  /** The season share image ("My Eurovision 2027"), for this season. */
  shareImageSeasonId: string | null;
  /**
   * The official lineup the contest on screen was opened from (the picker's
   * National finals tab), while it's still that contest: its card offers
   * to put it in a season. `name` is the contest name it opened with.
   */
  openedLineup: { countryCode: string; year: number; name: string } | null;
};

export const useSeasonUiStore = create<SeasonUiState>()(() => ({
  board: false,
  details: false,
  deleteSeasonId: null,
  addFinal: null,
  askOnce: null,
  sharedSeasonId: null,
  copy: null,
  shareImageSeasonId: null,
  openedLineup: null,
}));

export const openCountriesBoard = () =>
  useSeasonUiStore.setState({ board: true });
export const openSeasonDetails = () =>
  useSeasonUiStore.setState({ details: true });
export const openDeleteSeason = (seasonId: string) =>
  useSeasonUiStore.setState({ deleteSeasonId: seasonId });
export const openAddNationalFinal = (countryCode?: string) =>
  useSeasonUiStore.setState({ addFinal: { countryCode } });

export const showSharedSeason = (seasonId: string) =>
  useSeasonUiStore.setState({ sharedSeasonId: seasonId });
export const openCopySeason = (copy: NonNullable<SeasonUiState['copy']>) =>
  useSeasonUiStore.setState({ copy });
export const openSeasonShareImage = (seasonId: string) =>
  useSeasonUiStore.setState({ shareImageSeasonId: seasonId });
