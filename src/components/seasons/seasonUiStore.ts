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
};

export const useSeasonUiStore = create<SeasonUiState>()(() => ({
  board: false,
  details: false,
  deleteSeasonId: null,
  addFinal: null,
  askOnce: null,
}));

export const openCountriesBoard = () =>
  useSeasonUiStore.setState({ board: true });
export const openSeasonDetails = () =>
  useSeasonUiStore.setState({ details: true });
export const openDeleteSeason = (seasonId: string) =>
  useSeasonUiStore.setState({ deleteSeasonId: seasonId });
export const openAddNationalFinal = (countryCode?: string) =>
  useSeasonUiStore.setState({ addFinal: { countryCode } });
