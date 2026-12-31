import { useConfirmationStore } from './confirmationStore';
import { useCountriesStore } from './countriesStore';
import {
  DEFAULT_POINTS_SYSTEM,
  DEFAULT_PRESENTATION_SETTINGS,
  DEFAULT_SETTINGS,
  Settings,
  useGeneralStore,
} from './generalStore';
import { applyHistoricalNames } from './historicalNames';

/**
 * What lives among the settings but isn't one: the open contest's details,
 * things the fan made or picked, and where Settings was left.
 */
const KEPT_KEYS = [
  'contestName',
  'contestDescription',
  'contestType',
  'contestYear',
  'hostingCountryCode',
  'defaultEntryOverrides',
  'calendarPinned',
  'calendarHidden',
  'winterToastSeason',
  'lastOpenedSettingsTab',
  'lastOpenedGeneralSettingsCategory',
] as const satisfies readonly (keyof Settings)[];

/**
 * Settings → Reset: the settings, points, odds, relations and presentation
 * options as they were at first, and every turned-off question back. The
 * open contest, the show on the board, and everything else kept on the
 * device (trivia, presets, seasons, the calendar) stay. An account's synced
 * settings follow through `SyncUserPreferences`.
 */
export const resetSettings = () => {
  const { settings, setSettings, setPresentationSettings } =
    useGeneralStore.getState();
  const { getAllCountries, loadYearOdds } = useCountriesStore.getState();
  const kept = Object.fromEntries(KEPT_KEYS.map((key) => [key, settings[key]]));

  setSettings({
    ...DEFAULT_SETTINGS,
    ...kept,
    // The blocs the fan made stay in the list.
    diaspora: {
      ...DEFAULT_SETTINGS.diaspora,
      customGroups: settings.diaspora.customGroups,
    },
  });

  const { isPresenting } = useGeneralStore.getState().presentationSettings;

  setPresentationSettings({ ...DEFAULT_PRESENTATION_SETTINGS, isPresenting });
  // Not `pointsSystem`: a show that's running finishes with its own.
  useGeneralStore.setState({
    settingsPointsSystem: DEFAULT_POINTS_SYSTEM,
    settingsTelevotePointsSystem: DEFAULT_POINTS_SYSTEM,
  });
  loadYearOdds(getAllCountries());
  useConfirmationStore.getState().resetAllConfirmations();

  if (!settings.useHistoricalNames) applyHistoricalNames(true);
};
