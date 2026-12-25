'use client';

import isDeepEqual from 'fast-deep-equal';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo } from 'react';

import { useCreateErrorMutation } from '@/api/errors';
import { TriangleAlertIcon } from '@/assets/icons/TriangleAlertIcon';
import Button from '@/components/common/Button';
import type { ErrorWithComponentStack } from '@/components/common/ComponentStackBoundary';
import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import {
  CHUNK_RELOAD_KEY,
  shouldReloadForChunkError,
} from '@/helpers/chunkReloadGuard';
import { storeTrail } from '@/helpers/storeUpdateTrail';
import type { EventStage } from '@/models';
import { LIVE_BUNDLE_VERSION } from '@/native/liveUpdate';
import { noteReviewSetback } from '@/native/review';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

// The trail of store writes goes into the report (React's #185 names only
// the last update). Started when this module loads, with the app.
if (typeof window !== 'undefined') {
  storeTrail.watch('scoreboard', useScoreboardStore);
  storeTrail.watch('general', useGeneralStore);
}

// Read lazily: this module is a client component, but it can still be
// *evaluated* during SSR/prerender, where `navigator` does not exist.
const getUserDetails = () =>
  typeof navigator === 'undefined'
    ? {}
    : {
        platform: navigator.platform,
        userAgent: navigator.userAgent,
        language: navigator.language,
        screenWidth:
          typeof window !== 'undefined' ? window.innerWidth : undefined,
        screenHeight:
          typeof window !== 'undefined' ? window.innerHeight : undefined,
        // Native apps: which live-update bundle crashed.
        appBundle: LIVE_BUNDLE_VERSION || undefined,
      };

const countryCodes = (countries: unknown) =>
  Array.isArray(countries)
    ? countries.map((country) => (country as { code?: string } | null)?.code)
    : countries;

/** The stages as the report shows them, whatever shape they are in. */
function summarizeStages(stages: EventStage[] | unknown) {
  if (!Array.isArray(stages)) return stages;

  try {
    return stages.map((stage: EventStage) => ({
      id: stage.id,
      name: stage.name,
      votingMode: stage.votingMode,
      combineBy: stage.combineBy,
      isOver: stage.isOver,
      isJuryVoting: stage.isJuryVoting,
      isLastStage: stage.isLastStage,
      qualifiesTo: stage.qualifiesTo,
      countries: countryCodes(stage.countries),
      votingCountries: countryCodes(stage.votingCountries),
      voterChannels: stage.voterChannels,
    }));
  } catch (summaryError) {
    return { unreadable: String(summaryError) };
  }
}

export default function Error({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const t = useTranslations();

  const generalState = useGeneralStore((state) => state);
  const scoreboardState = useScoreboardStore((state) => state);
  const createErrorMutation = useCreateErrorMutation();

  // Generate a unique key for this error to track if it's been reported
  const errorKey = useMemo(() => {
    const message = error.message || 'Unknown error occurred';
    const stack = error.stack || '';

    // Create a stable key based on error message, and first line of stack
    const stackFirstLine = stack.split('\n')[0] || '';
    const keyContent = `${message}|${stackFirstLine}`;

    // Create a simple hash from the content
    let hash = 0;

    for (let i = 0; i < keyContent.length; i += 1) {
      const char = keyContent.charCodeAt(i);

      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return `error_reported_${Math.abs(hash).toString(36)}`;
  }, [error.message, error.stack]);

  const isSameSettingsPointsSystem = isDeepEqual(
    generalState.pointsSystem,
    generalState.settingsPointsSystem,
  );
  const isDefaultPointsSystem = isDeepEqual(
    generalState.pointsSystem,
    PREDEFINED_SYSTEMS_MAP.default,
  );
  const generalInfo = {
    pointsSystem: isDefaultPointsSystem ? 'Default' : generalState.pointsSystem,
    settingsPointsSystem: isSameSettingsPointsSystem
      ? 'Same'
      : generalState.settingsPointsSystem,
    settings: generalState.settings,
    theme: generalState.customTheme || generalState.themeYear,
    // [ms before the last write, store, changed keys], oldest first.
    recentStoreUpdates: storeTrail.read(),
  };

  const scoreboardInfo = {
    currentStageId: scoreboardState.currentStageId,
    votingCountryIndex: scoreboardState.votingCountryIndex,
    votingPointsIndex: scoreboardState.votingPointsIndex,
    televotingProgress: scoreboardState.televotingProgress,
    startCounter: scoreboardState.startCounter,
    restartCounter: scoreboardState.restartCounter,
    // The crash may come from malformed saved stages; summarizing them must
    // not crash the error page too, or the report never goes out.
    eventStages: summarizeStages(scoreboardState.eventStages),
  };

  const messageToShare =
    (error.stack || error.message || 'Unknown error occurred') +
    '\n\n' +
    'User Details: ' +
    JSON.stringify(getUserDetails());

  // A crash: the apps won't ask for a store rating this session.
  useEffect(() => noteReviewSetback(), []);

  // Silently report error to backend (for both authenticated and unauthenticated users)
  // Use localStorage to prevent duplicate reports on page refresh
  useEffect(() => {
    const isDev = process.env.NODE_ENV === 'development';

    if (isDev) {
      return;
    }

    const isFailedToLoadChunkError = error.message.includes(
      'Failed to load chunk ',
    );

    if (
      isFailedToLoadChunkError &&
      shouldReloadForChunkError(
        localStorage.getItem(CHUNK_RELOAD_KEY),
        Date.now(),
      )
    ) {
      // A full localStorage throws here; the error page must not.
      try {
        localStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
      } catch {
        // Reload anyway.
      }
      window.location.reload();

      return;
    }

    // Check if this error has already been reported
    const hasBeenReported = localStorage.getItem(errorKey);

    if (!hasBeenReported && !isFailedToLoadChunkError) {
      // Mark as reported before sending to prevent race conditions
      try {
        localStorage.setItem(errorKey, Date.now().toString());
      } catch {
        // Storage full or blocked: report anyway.
      }

      createErrorMutation.mutate({
        message: error.message || 'Unknown error occurred',
        stack: error.stack,
        // Attached by ComponentStackBoundary around the main view; the API
        // takes up to 20 000 characters.
        componentStack: (
          error as ErrorWithComponentStack
        ).componentStack?.slice(0, 20000),
        userDetails: getUserDetails(),
        generalInfo,
        scoreboardInfo,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errorKey]);

  if (window.innerWidth < 768) {
    document.querySelector('#root')?.classList.add('!h-auto', '!overflow-auto');
    document.querySelector('html')?.classList.add('!h-auto', '!overflow-auto');
    document.querySelector('body')?.classList.add('!h-auto', '!overflow-auto');
  }

  return (
    <html data-theme="2022" suppressHydrationWarning>
      <body>
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary-950 via-primary-900 to-primary-800 p-6 text-white overflow-y-auto">
          <div className="max-w-2xl w-full">
            {/* Error Card */}
            <div className="bg-primary-800/50 backdrop-blur-sm rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
              {/* Header Section */}
              <div className="bg-gradient-to-br from-white/10 to-primary-800/60 px-8 py-10 text-center border-b border-white/10">
                <div className="flex justify-center mb-6">
                  <div className="relative">
                    {/* Pulsing background circle */}
                    <div className="absolute inset-0 bg-red-500/20 rounded-full animate-pulse blur-xl"></div>
                    {/* Icon container */}
                    <div className="relative bg-red-500/20 rounded-full p-6 border-2 border-red-500/50">
                      <TriangleAlertIcon className="w-16 h-16 text-red-400" />
                    </div>
                  </div>
                </div>

                <h1 className="text-3xl font-bold text-white mb-3">
                  {t('error.title')}
                </h1>
                <p className="text-primary-300 text-base">
                  {t('error.description')}
                </p>
              </div>

              {/* Error Details Section */}
              <div className="px-8 py-8">
                <div className="flex items-center justify-between mb-2">
                  {/* Error Message */}
                  <h3 className="text-primary-300 text-sm font-medium">
                    {t('error.error')}:
                  </h3>
                  <Button
                    variant="tertiary"
                    onClick={() => {
                      navigator.clipboard.writeText(messageToShare);
                    }}
                  >
                    {t('common.copy')}
                  </Button>
                </div>
                <div className="bg-primary-900/60 rounded-lg flex items-center justify-between border border-white/10 p-5 mb-6 max-h-[150px] overflow-auto">
                  <p className="text-sm font-mono text-red-300 break-words">
                    {error.message || 'Unknown error occurred'}
                  </p>
                </div>

                {/* Info Section */}
                <div className="space-y-4 mb-8">
                  <div className="flex items-start gap-3 text-primary-200">
                    <div className="mt-0.5 text-primary-400">•</div>
                    <p className="text-sm leading-relaxed">
                      {t('error.errorInfoReloadPage')}
                    </p>
                  </div>
                  <div className="flex items-start gap-3 text-primary-200">
                    <div className="mt-0.5 text-primary-400">•</div>
                    <p className="text-sm leading-relaxed">
                      {t('error.errorInfoResetApplication')}
                    </p>
                  </div>
                  <div className="flex items-start gap-3 text-primary-200">
                    <div className="mt-0.5 text-primary-400">•</div>
                    <p className="text-sm leading-relaxed">
                      {t('error.errorInfoNotAffected')}
                    </p>
                  </div>
                  <div className="flex items-start gap-3 text-primary-200">
                    <div className="mt-0.5 text-primary-400">•</div>
                    <p className="text-sm leading-relaxed">
                      {t('error.errorInfoReport')}{' '}
                      <a
                        href={`mailto:sasha.shysh23@gmail.com?subject=Error Report&body=${messageToShare}`}
                        className="text-primary-300 hover:text-white underline transition-colors"
                      >
                        sasha.shysh23@gmail.com
                      </a>
                      .
                    </p>
                  </div>
                </div>

                <div className="flex justify-center items-center gap-4">
                  <Button
                    onClick={() => window.location.reload()}
                    className="!px-8 !py-3 text-base font-semibold bg-primary-700 hover:bg-primary-600 border border-white/10 shadow-lg hover:shadow-xl transition-all duration-500 transform hover:scale-105"
                  >
                    {t('error.reloadPage')}
                  </Button>
                  <Button
                    onClick={() => {
                      reset();
                      window.location.reload();
                      localStorage.clear();
                    }}
                    variant="destructive"
                    className="!px-8 !py-3 text-base font-semibold bg-primary-700 hover:bg-primary-600 border border-white/10 shadow-lg hover:shadow-xl transition-all duration-500 transform hover:scale-105"
                  >
                    {t('error.resetApplication')}
                  </Button>
                </div>
              </div>

              {/* Footer */}
              <div className="bg-primary-900/40 px-8 py-4 border-t border-white/10">
                <p className="text-xs text-center text-primary-400">
                  Error ID: {Date.now().toString(36).toUpperCase()}
                </p>
              </div>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
