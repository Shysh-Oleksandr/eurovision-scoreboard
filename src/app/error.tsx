'use client';

import isDeepEqual from 'fast-deep-equal';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { api } from '@/api/client';
import type { CreateErrorInput } from '@/api/errors';
import type { ErrorWithComponentStack } from '@/components/common/ComponentStackBoundary';
import { readFitPasses } from '@/components/simulation/columnLayout/fitLoopGuard';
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

const EMAIL = 'sasha.shysh23@gmail.com';
const UNKNOWN = 'Unknown error occurred';
/** Mail apps cut (or refuse) links past about 2000 characters. */
const MAIL_DETAILS_LENGTH = 1200;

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

/** The settings that shape the show, for the report. */
function summarizeGeneral() {
  const state = useGeneralStore.getState();

  return {
    pointsSystem: isDeepEqual(
      state.pointsSystem,
      PREDEFINED_SYSTEMS_MAP.default,
    )
      ? 'Default'
      : state.pointsSystem,
    settingsPointsSystem: isDeepEqual(
      state.pointsSystem,
      state.settingsPointsSystem,
    )
      ? 'Same'
      : state.settingsPointsSystem,
    settings: state.settings,
    theme: state.customTheme || state.themeYear,
    // [ms before the last write, store, changed keys], oldest first.
    recentStoreUpdates: storeTrail.read(),
    // The phone board's last fit passes, newest last.
    fitPasses: readFitPasses(),
  };
}

function summarizeScoreboard() {
  const state = useScoreboardStore.getState();

  return {
    currentStageId: state.currentStageId,
    votingCountryIndex: state.votingCountryIndex,
    votingPointsIndex: state.votingPointsIndex,
    televotingProgress: state.televotingProgress,
    startCounter: state.startCounter,
    restartCounter: state.restartCounter,
    // The crash may come from malformed saved stages; summarizing them must
    // not crash the error page too, or the report never goes out.
    eventStages: summarizeStages(state.eventStages),
  };
}

/** A broken store must not stop the report (or this page). */
const readable = <T,>(read: () => T) => {
  try {
    return read();
  } catch (readError) {
    return { unreadable: String(readError) };
  }
};

/** localStorage that is full or blocked throws; nothing here may. */
const stored = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Carry on without it.
  }
};

/** Names an error by its message and first stack line, to report it once. */
function reportedKey(error: Error) {
  const stackFirstLine = (error.stack || '').split('\n')[0] || '';
  const content = `${error.message || UNKNOWN}|${stackFirstLine}`;
  let hash = 0;

  for (let i = 0; i < content.length; i += 1) {
    hash = (hash << 5) - hash + content.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }

  return `error_reported_${Math.abs(hash).toString(36)}`;
}

/** Sends the error to the backend, signed in or not, once per device. */
function report(error: Error) {
  if (process.env.NODE_ENV === 'development') return;

  const message = error.message || UNKNOWN;

  if (message.includes('Failed to load chunk ')) {
    if (shouldReloadForChunkError(stored(CHUNK_RELOAD_KEY), Date.now())) {
      store(CHUNK_RELOAD_KEY, String(Date.now()));
      window.location.reload();
    }

    return;
  }

  const key = reportedKey(error);

  if (stored(key)) return;
  // Marked before sending, so two runs don't both send it.
  store(key, String(Date.now()));

  api
    .post('/errors', {
      message,
      stack: error.stack,
      // Attached by ComponentStackBoundary around the main view; the API
      // takes up to 20 000 characters.
      componentStack: (error as ErrorWithComponentStack).componentStack?.slice(
        0,
        20000,
      ),
      userDetails: getUserDetails(),
      generalInfo: readable(summarizeGeneral),
      scoreboardInfo: readable(summarizeScoreboard),
    } satisfies CreateErrorInput)
    .catch(() => {
      // Offline, or the API is down: nothing to tell the fan about it.
    });
}

const QUIET = 'dp-act dp-act--quiet text-white';
const BUTTON =
  'inline-flex h-[46px] flex-auto items-center justify-center rounded-xl px-4 text-[13.5px] font-extrabold leading-none 2cols:flex-none';

/**
 * What shows when a page crashes, inside the root layout and so in the fan's
 * own theme. The crash may come from a store, a shared part or a saved
 * setting, so this page uses none of them: plain buttons, `<details>`, and
 * stores read only for the report.
 */
export default function Error({ error }: { error: Error }) {
  const t = useTranslations();
  const [isAsking, setIsAsking] = useState(false);
  const [copied, setCopied] = useState(false);

  // A crash: the apps won't ask for a store rating this session.
  useEffect(() => noteReviewSetback(), []);

  useEffect(() => report(error), [error]);

  const details = error.stack?.includes(error.message)
    ? error.stack
    : [error.message || UNKNOWN, error.stack].filter(Boolean).join('\n');

  const withDevice = () =>
    `${details}\n\nUser Details: ${JSON.stringify(getUserDetails())}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(withDevice());
      setCopied(true);
    } catch {
      // No clipboard: the text above can be selected.
    }
  };

  const resetApp = () => {
    try {
      localStorage.clear();
    } catch {
      // Storage is blocked, so there was nothing in it.
    }
    window.location.reload();
  };

  return (
    <main className="h-full overflow-y-auto bg-p-950 text-white safe-area-padding">
      <div className="dp-flat mx-auto flex min-h-full max-w-[560px] flex-col justify-center px-5 py-10">
        <h1 className="text-[24px] font-extrabold leading-[1.25] tracking-[-0.022em] text-balance">
          {t('error.title')}
        </h1>
        <p className="mt-2 text-[15px] font-medium leading-[1.5] text-white/85 text-pretty">
          {t('error.text')}
        </p>

        {isAsking ? (
          <div
            role="group"
            aria-label={t('error.reset')}
            className="mt-6 rounded-[14px] border border-hair bg-p-900 p-4"
          >
            <p className="text-[14px] font-medium leading-[1.5] text-white/85 text-pretty">
              {t('error.resetText')}
            </p>
            <div className="mt-4 flex flex-wrap-reverse justify-end gap-2">
              <button
                type="button"
                // The question took the pressed button's place.
                autoFocus
                onClick={() => setIsAsking(false)}
                className={`${BUTTON} ${QUIET}`}
              >
                {t('error.keep')}
              </button>
              <button
                type="button"
                onClick={resetApp}
                className={`${BUTTON} dp-danger text-white`}
              >
                {t('error.reset')}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className={`${BUTTON} dp-cta !px-6 uppercase`}
            >
              {t('error.reload')}
            </button>
            <button
              type="button"
              onClick={() => setIsAsking(true)}
              className={`${BUTTON} ${QUIET}`}
            >
              {t('error.reset')}
            </button>
          </div>
        )}

        <p className="mt-8 text-[14px] font-medium leading-[1.5] text-white/75 text-pretty">
          {t('error.writeToMe')}{' '}
          <a
            href={`mailto:${EMAIL}?subject=${encodeURIComponent(
              'DouzePoints error',
            )}&body=${encodeURIComponent(
              `\n\n\n${details.slice(0, MAIL_DETAILS_LENGTH)}`,
            )}`}
            className="whitespace-nowrap font-bold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white"
          >
            {EMAIL}
          </a>
        </p>

        <details className="mt-3 border-t border-hair">
          <summary className="cursor-pointer rounded-lg text-[13px] font-semibold leading-[44px] text-white/75 marker:text-white/50 hover:text-white">
            {t('error.details')}
          </summary>
          <pre className="max-h-[220px] select-text overflow-auto whitespace-pre-wrap break-words rounded-xl bg-black/25 p-3 font-mono text-[12px] leading-[1.5] text-white/85">
            {details}
          </pre>
          <button
            type="button"
            onClick={copy}
            className={`${BUTTON} dp-act mt-2 !h-[40px] !px-3 !text-[13px] text-white`}
          >
            <span aria-live="polite">
              {copied ? t('error.copied') : t('common.copy')}
            </span>
          </button>
        </details>
      </div>
    </main>
  );
}
