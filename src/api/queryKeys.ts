/**
 * Centralized query keys for React Query.
 * Using a consistent pattern makes it easy to clear user-specific data on logout.
 */

export const queryKeys = {
  // User-specific queries (prefixed with 'user')
  user: {
    profile: () => ['user', 'profile'] as const,
    customEntries: () => ['user', 'custom-entries'] as const,
    customEntryGroups: () => ['user', 'custom-entry-groups'] as const,
    /** Flags uploaded for contests' own country flags (`src/api/entryFlags.ts`). */
    entryFlags: () => ['user', 'entry-flags'] as const,
    /** The fan's suggestions for official themes' sounds. */
    soundSuggestions: () => ['user', 'sound-suggestions'] as const,
    soundSuggestionCheck: (input: Record<string, unknown>) =>
      ['user', 'sound-suggestion-check', input] as const,
    /** Prefix for invalidating all current-user theme list queries */
    themes: () => ['user', 'themes'] as const,
    themeGroups: () => ['user', 'theme-groups'] as const,
    themesMeList: (filters: {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: string;
      startDate?: string;
      endDate?: string;
      hasCustomAudio?: boolean;
      hasCustomFonts?: boolean;
      hasBackgroundVideo?: boolean;
      groupId?: string;
    }) => ['user', 'themes', 'me', filters] as const,
    themeById: (id: string) => ['user', 'theme', id] as const,
    /** Prefix for invalidating all saved-theme list queries */
    savedThemes: () => ['user', 'saved-themes'] as const,
    savedThemesList: (filters: {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: string;
      startDate?: string;
      endDate?: string;
      hasCustomAudio?: boolean;
      hasCustomFonts?: boolean;
      hasBackgroundVideo?: boolean;
    }) => ['user', 'saved-themes', filters] as const,
    /** Prefix for invalidating all current-user font library queries */
    fonts: () => ['user', 'fonts'] as const,
    fontsMeList: (filters: {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: string;
    }) => ['user', 'fonts', 'me', filters] as const,
    fontById: (id: string) => ['user', 'font', id] as const,
    themesState: (ids: string[]) =>
      ['user', 'themes-state', { ids: [...ids].sort() }] as const,
    /** Prefix for invalidating all current-user contest list queries */
    contests: () => ['user', 'contests'] as const,
    /**
     * Every result of my finished contests (History's Yours). Under
     * `contests()`, so whatever changes a contest refreshes it.
     */
    myResults: () => ['user', 'contests', 'results'] as const,
    contestGroups: () => ['user', 'contest-groups'] as const,
    contestsMeList: (filters: {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: string;
      startDate?: string;
      endDate?: string;
      year?: number;
      groupId?: string;
    }) => ['user', 'contests', 'me', filters] as const,
    contestById: (id: string) => ['user', 'contest', id] as const,
    /** The account's seasons (`GET /seasons/me`, `src/seasons/`). */
    seasons: () => ['user', 'seasons'] as const,
    /** Saved seasons (`GET /seasons/me/saved`). */
    savedSeasons: (filters: Record<string, unknown> = {}) =>
      ['user', 'saved-seasons', filters] as const,
    seasonsState: (ids: string[]) =>
      ['user', 'seasons-state', { ids: [...ids].sort() }] as const,
    /** Prefix for invalidating all saved-contest list queries */
    savedContests: () => ['user', 'saved-contests'] as const,
    savedContestsList: (filters: {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: string;
      startDate?: string;
      endDate?: string;
      year?: number;
    }) => ['user', 'saved-contests', filters] as const,
    contestsState: (ids: string[]) =>
      ['user', 'contests-state', { ids: [...ids].sort() }] as const,
    /** Prefix for invalidating the current user's cloud design lists */
    designs: () => ['user', 'designs'] as const,
    designsMeList: (filters: Record<string, unknown>) =>
      ['user', 'designs', 'me', filters] as const,
    savedDesigns: () => ['user', 'saved-designs'] as const,
    savedDesignsList: (filters: Record<string, unknown>) =>
      ['user', 'saved-designs', filters] as const,
    designsState: (ids: string[]) =>
      ['user', 'designs-state', { ids: [...ids].sort() }] as const,
    /** Prefix for the current user's calendar event lists (Yours, Saved). */
    calendarEvents: () => ['user', 'calendar-events'] as const,
    calendarEventsMe: (filters: Record<string, unknown>) =>
      ['user', 'calendar-events', 'me', filters] as const,
    calendarEventsSaved: (filters: Record<string, unknown>) =>
      ['user', 'calendar-events', 'saved', filters] as const,
    calendarEventsState: (ids: string[]) =>
      ['user', 'calendar-events-state', { ids: [...ids].sort() }] as const,
    /** The current user's lineup and entry suggestions and their statuses. */
    lineupSuggestions: () => ['user', 'lineup-suggestions'] as const,
    /** Library lineups like the one being suggested (signed-in route). */
    lineupMatches: (params: Record<string, unknown>) =>
      ['user', 'lineup-matches', params] as const,
    /** One of the user's contests as saved, for the Suggest preview. */
    contestSnapshot: (contestId: string) =>
      ['user', 'contest-snapshot', contestId] as const,
    reportsStateAll: () => ['user', 'reports-state'] as const,
    blockedUsers: () => ['user', 'blocked-users'] as const,
    reportsState: (targetType: string, ids: string[]) =>
      ['user', 'reports-state', targetType, { ids: [...ids].sort() }] as const,
    quickSelectContests: () => ['user', 'quick-select-contests'] as const,
    quickSelectThemes: () => ['user', 'quick-select-themes'] as const,
    quickSelectState: (ids: string[]) =>
      ['user', 'quick-select-state', { ids: [...ids].sort() }] as const,
    preferences: () => ['user', 'preferences'] as const,
    profileSummary: () => ['user', 'profile-summary'] as const,
    signInMethods: () => ['user', 'sign-in-methods'] as const,
    /** "Your year" (`.scratch/your-year/spec.md`); an object so the copy persists. */
    yourYear: (year: number) => ['user', 'your-year', { year }] as const,
    yourYearYears: () => ['user', 'your-year-years'] as const,
    /** Someone's public recap and years (not kept on the device). */
    publicYourYear: (userId: string, year: number) =>
      ['public-your-year', userId, year] as const,
    publicYourYearYears: (userId: string) =>
      ['public-your-year-years', userId] as const,
    // Add more user-specific queries here in the future:
    // savedEvents: () => ['user', 'saved-events'] as const,
  },

  // Users
  users: {
    search: (filters: { page?: number; search?: string }) =>
      ['users', 'search', filters] as const,
  },

  // Follows
  follows: {
    status: (userId: string) => ['follows', 'status', userId] as const,
    followers: (userId: string, filters: { page?: number; search?: string }) =>
      ['follows', 'followers', userId, filters] as const,
    followingFeed: (filters: {
      page?: number;
      type?: string;
      search?: string;
      sortBy?: string;
      sortOrder?: string;
      startDate?: string;
      endDate?: string;
    }) => ['follows', 'following-feed', filters] as const,
  },

  // Public queries
  public: {
    /** An edition's real artists and songs, from its lineup file (graphics). */
    editionSongs: (contestType: string, year: string) =>
      ['public', 'edition-songs', contestType, year] as const,
    themes: (filters: {
      page?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: string;
      startDate?: string;
      endDate?: string;
      hasCustomAudio?: boolean;
      hasCustomFonts?: boolean;
      hasBackgroundVideo?: boolean;
    }) => ['public', 'themes', filters] as const,
    fonts: (filters: {
      limit?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: string;
    }) => ['public', 'fonts', filters] as const,
    contests: (filters: {
      page?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: string;
      startDate?: string;
      endDate?: string;
      kind?: string;
    }) => ['public', 'contests', filters] as const,
    designs: (filters: Record<string, unknown>) =>
      ['public', 'designs', filters] as const,
    /** Community seasons (`GET /seasons/public`). */
    seasons: (filters: Record<string, unknown> = {}) =>
      ['public', 'seasons', filters] as const,
    /** Someone's public season (a card, a `?season=` link). */
    season: (id: string) => ['public', 'season', id] as const,
    /** Prefix for Community calendar events. */
    calendarEvents: () => ['public', 'calendar-events'] as const,
    calendarEventsList: (filters: Record<string, unknown>) =>
      ['public', 'calendar-events', 'list', filters] as const,
    calendarEvent: (id: string) =>
      ['public', 'calendar-events', 'one', id] as const,
    /** The setup's calendar row; keyed by viewer so a sign-in refetches it. */
    calendarRow: (params: Record<string, unknown>) =>
      ['public', 'calendar-events', 'row', params] as const,
    /** The Calendar's Month tab: one month of official and saved events. */
    calendarMonth: (params: Record<string, unknown>) =>
      ['public', 'calendar-events', 'month', params] as const,
    calendarMatches: (params: Record<string, unknown>) =>
      ['public', 'calendar-events', 'matches', params] as const,
    /** Prefix for the national final library (official lineups and entries). */
    lineups: () => ['public', 'lineups'] as const,
    officialLineups: (params: { year: number; country?: string }) =>
      ['public', 'lineups', 'official', params] as const,
    officialLineupYears: () => ['public', 'lineups', 'years'] as const,
    officialLineup: (id: string) => ['public', 'lineups', 'one', id] as const,
    officialEntries: (year: number) =>
      ['public', 'lineups', 'entries', year] as const,
    /** The sound library: its sounds and sets in one answer. */
    soundLibrary: () => ['public', 'sound-library'] as const,
    leaderboard: (year: number | 'global') =>
      ['public', 'leaderboard', year] as const,
    /** Fans' numbers for an edition's entries (History's Fans vs reality). */
    editionEntryStats: (type: string, year: number) =>
      ['public', 'edition-entry-stats', type, year] as const,
    userContent: (
      userId: string,
      filters: {
        page?: number;
        type?: string;
        search?: string;
        sortBy?: string;
        sortOrder?: string;
        startDate?: string;
        endDate?: string;
      },
    ) => ['public', 'user-content', userId, filters] as const,
    /** A fan's public finished contests; a block between two fans hides them. */
    fanResults: (userId: string) => ['public', 'fan-results', userId] as const,
  },

  // Moderation queue (admin only)
  /** What lives on this device only (IndexedDB), never the account's. */
  device: {
    /** Seasons kept on this device (`src/seasons/seasonDevice.ts`). */
    seasons: (openSeasonId: string | null) =>
      ['device', 'seasons', openSeasonId] as const,
  },
  moderation: {
    all: () => ['moderation'] as const,
    reports: (params: { status: 'open' | 'resolved'; page: number }) =>
      ['moderation', 'reports', params] as const,
    lineupQueueAll: () => ['moderation', 'lineup-queue'] as const,
    officialList: () => ['moderation', 'lineup-official'] as const,
    lineupQueue: (kind: 'lineup' | 'entry') =>
      ['moderation', 'lineup-queue', kind] as const,
    /** Prefix for the sound library's admin page. */
    sounds: () => ['moderation', 'sounds'] as const,
    soundCandidatesAll: () => ['moderation', 'sounds', 'candidates'] as const,
    soundCandidates: (filter: Record<string, unknown>) =>
      ['moderation', 'sounds', 'candidates', filter] as const,
    soundLibrary: () => ['moderation', 'sounds', 'library'] as const,
    soundThemes: (page: number) =>
      ['moderation', 'sounds', 'themes', page] as const,
    soundSuggestions: () => ['moderation', 'sounds', 'suggestions'] as const,
    soundSuggestionsOf: (themeId: string) =>
      ['moderation', 'sounds', 'suggestions', themeId] as const,
    soundOfficialList: () => ['moderation', 'sounds', 'official'] as const,
    soundOfficialDraft: (themeId: string) =>
      ['moderation', 'sounds', 'official', themeId] as const,
  },

  // Errors queries (admin only)
  errors: {
    all: () => ['errors'] as const,
    list: (params: {
      page?: number;
      limit?: number;
      message?: string;
      userId?: string;
      dateFrom?: string;
      dateTo?: string;
      sortBy?: string;
      sortOrder?: string;
    }) => ['errors', 'list', params] as const,
    detail: (id: string) => ['errors', 'detail', id] as const,
  },

  // Legacy keys (for backward compatibility)
  legacy: {
    meProfile: () => ['me-profile'] as const,
    me: () => ['me'] as const,
  },
} as const;

/**
 * Get all user-specific query key prefixes.
 * These will be cleared on logout.
 */
export const getUserQueryKeyPrefixes = () => [
  queryKeys.user.profile(),
  queryKeys.user.customEntries(),
  queryKeys.user.customEntryGroups(),
  queryKeys.user.entryFlags(),
  queryKeys.user.themes(),
  queryKeys.user.savedThemes(),
  queryKeys.user.themeGroups(),
  queryKeys.user.fonts(),
  queryKeys.user.contests(),
  queryKeys.user.seasons(),
  ['user', 'saved-seasons'] as const,
  ['user', 'seasons-state'] as const,
  queryKeys.user.savedContests(),
  queryKeys.user.contestGroups(),
  queryKeys.user.designs(),
  queryKeys.user.savedDesigns(),
  queryKeys.user.calendarEvents(),
  ['user', 'calendar-events-state'] as const,
  queryKeys.user.lineupSuggestions(),
  queryKeys.user.reportsStateAll(),
  queryKeys.user.blockedUsers(),
  queryKeys.user.preferences(),
  queryKeys.user.profileSummary(),
  queryKeys.user.signInMethods(),
  ['user', 'your-year'] as const,
  queryKeys.user.yourYearYears(),
  queryKeys.follows.followingFeed({}),
  queryKeys.legacy.meProfile(),
  queryKeys.legacy.me(),
];
