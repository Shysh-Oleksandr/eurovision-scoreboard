'use client';
import { ChevronLeft, ChevronRight, Flag, Share2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import CallPicture from './CallPicture';
import { useCardContext } from './useCardContext';
import { type RecapViewer, useYourYearUiStore } from './yourYearUiStore';

import {
  usePublicYourYearQuery,
  useYourYearBlurbsMutation,
  useYourYearQuery,
  useYourYearVisibilityMutation,
} from '@/api/yourYear';
import Button from '@/components/common/Button';
import FramedModal from '@/components/common/Modal/FramedModal';
import { ShareToggle } from '@/components/simulation/share/controls';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { openReportDialog } from '@/state/reportDialogStore';
import { useAuthStore } from '@/state/useAuthStore';
import { buildCalls, type Call, type CallExtras } from '@/yourYear/calls';
import type { YearRecap } from '@/yourYear/types';

/**
 * "Your year in DouzePoints", announced like a jury spokesperson
 * (`.impeccable/surfaces/src-components-youryear-youryearmodal-tsx.md`):
 * one call at a time in the simulation's voter window, a picture over a
 * flat caption bar and the accent progress line, and the call's one line
 * under it. Tap the picture, Next or → for the next call; Show all lists
 * every call at once. The last call is the label, with Share image.
 */
const YourYearModal: React.FC<{
  year: number;
  /** Someone else's public recap: read only, no share, Report instead. */
  viewer?: RecapViewer | null;
}> = ({ year, viewer = null }) => {
  const t = useTranslations('yourYear');
  const tModeration = useTranslations('moderation');
  const close = useYourYearUiStore((state) => state.close);
  const offline = useIsOffline();
  const own = useYourYearQuery(year, !viewer);
  const theirs = usePublicYourYearQuery(viewer?.userId ?? null, year);
  const query = viewer ? theirs : own;
  const recap = query.data;
  const [showAll, setShowAll] = useState(false);
  const hasCalls = !!recap && recap.tier !== 'none';
  const signedIn = !!useAuthStore((state) => state.user);

  useRecapBlurbs(viewer ? undefined : recap, year);

  let body: React.ReactNode;

  if (hasCalls) {
    body = showAll ? (
      <Scroll>
        <CallList recap={recap} owner={!viewer} />
      </Scroll>
    ) : (
      <Spokesperson
        recap={recap}
        owner={!viewer}
        onShowAll={() => setShowAll(true)}
      />
    );
  } else {
    let message = t('loading');

    if (recap) message = t('nothing', { year });
    else if (offline) message = t('offline');
    else if (query.isError) message = t('error');

    body = (
      <Scroll>
        <div className="flex flex-col items-start gap-3" role="status">
          <p className="text-[15px] font-semibold text-white/80 text-balance">
            {message}
          </p>
          {!recap && !offline && query.isError && (
            <Button variant="surface" size="md" onClick={() => query.refetch()}>
              {t('retry')}
            </Button>
          )}
        </div>
      </Scroll>
    );
  }

  return (
    <FramedModal
      isOpen
      onClose={close}
      title={
        viewer
          ? t('viewerTitle', { name: viewer.name, year })
          : t('profileEntry', { year })
      }
      overlayClassName="!z-[1110]"
      headerEnd={
        hasCalls ? (
          <>
            {viewer && signedIn && (
              <button
                type="button"
                className="dp-yy-switch"
                aria-label={tModeration('report')}
                title={tModeration('report')}
                onClick={() =>
                  openReportDialog({
                    type: 'year-recap',
                    id: recap.id,
                    name: t('viewerTitle', { name: viewer.name, year }),
                    creator: { _id: viewer.userId, name: viewer.name },
                  })
                }
              >
                <Flag className="size-4" aria-hidden />
              </button>
            )}
            <button
              type="button"
              className="dp-yy-switch"
              onClick={() => setShowAll((value) => !value)}
            >
              {showAll ? t('showCalls') : t('showAll')}
            </button>
          </>
        ) : undefined
      }
      widthClassName="2cols:!w-[min(100%,520px)] 2cols:!max-w-[520px]"
      heightClassName="2cols:!h-[min(680px,calc(100dvh-96px))]"
      bodyScrolls={false}
    >
      {body}
    </FramedModal>
  );
};

/**
 * Asks once per facts and language for the AI text of your own full-tier
 * recap while online (issue 06); the answer lands in the cached recap and
 * replaces the template lines in place. Viewers never ask.
 */
function useRecapBlurbs(recap: YearRecap | undefined, year: number) {
  const locale = useLocale();
  const offline = useIsOffline();
  const { mutate } = useYourYearBlurbsMutation(year);
  const asked = useRef<string | null>(null);

  useEffect(() => {
    if (!recap || recap.tier !== 'full' || recap.moderated || offline) return;
    const { ai } = recap;

    if (ai && ai.locale === locale && ai.factsHash === recap.factsHash) return;
    const key = `${recap.factsHash}:${locale}`;

    if (asked.current === key) return;
    asked.current = key;
    mutate(locale);
  }, [recap, locale, offline, mutate]);
}

/** "Show on my profile": the owner's switch, on the last call and in Show all. */
const ProfileSwitch: React.FC<{ recap: YearRecap }> = ({ recap }) => {
  const t = useTranslations('yourYear');
  const offline = useIsOffline();
  const { mutate, isPending, isError } = useYourYearVisibilityMutation(
    recap.year,
  );
  let note = recap.isPublic ? t('publicOn') : t('publicOff');

  if (isError) note = t('publicFailed');
  else if (offline) note = t('offline');

  return (
    <div className="dp-yy-public">
      <ShareToggle
        label={t('showOnProfile')}
        pressed={recap.isPublic}
        onChange={(pressed) => {
          if (!offline && !isPending) mutate(pressed);
        }}
      />
      <p className="dp-yy-public-note" aria-live="polite">
        {note}
      </p>
    </div>
  );
};

/** The jury and televote names, and the active theme's picture. */
function useCallExtras(): CallExtras {
  const tStats = useTranslations('simulation.finalStats');
  const stageImage = useGeneralStore(
    (state) =>
      state.customTheme?.backgroundImageUrl ?? state.theme.backgroundImage,
  );

  return useMemo(
    () => ({
      juryName: tStats('jury'),
      televoteName: tStats('televote'),
      stageImage: stageImage || undefined,
    }),
    [tStats, stageImage],
  );
}

/** A scrolling body with the modal's padding. */
const Scroll: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain narrow-scrollbar">
    <div className="dp-yy-pad">{children}</div>
  </div>
);

/** The share image's way in, the one accent fill on the surface. */
const ShareButton: React.FC<{ year: number }> = ({ year }) => {
  const t = useTranslations('yourYear');

  return (
    <Button
      variant="cta"
      size="lg"
      className="dp-yy-share"
      onClick={() => useYourYearUiStore.setState({ shareYear: year })}
      Icon={<Share2 className="size-[18px] flex-none" />}
    >
      {t('share')}
    </Button>
  );
};

const CallCaption: React.FC<{ call: Call; compact?: boolean }> = ({
  call,
  compact = false,
}) => {
  const title = (
    <span
      className={`dp-yy-title ${call.sentence ? 'is-sentence' : ''} ${
        compact ? 'is-compact' : ''
      } ${call.isLabel && !compact ? 'is-label' : ''}`}
    >
      {call.title}
    </span>
  );
  const caption = call.caption ? (
    <span className="dp-yy-caption">{call.caption}</span>
  ) : null;

  return call.captionFirst ? (
    <>
      {caption}
      {title}
    </>
  ) : (
    <>
      {title}
      {caption}
    </>
  );
};

const Spokesperson: React.FC<{
  recap: YearRecap;
  owner: boolean;
  onShowAll: () => void;
}> = ({ recap, owner, onShowAll }) => {
  const t = useTranslations('yourYear');
  const ctx = useCardContext();
  const extras = useCallExtras();
  const calls = useMemo(
    () => buildCalls(recap, ctx, extras),
    [recap, ctx, extras],
  );
  const [index, setIndex] = useState(0);
  const last = calls.length - 1;
  const current = Math.min(index, last);
  const call = calls[current];
  const isLast = current === last;

  const next = useCallback(
    () => setIndex((i) => Math.min(i + 1, last)),
    [last],
  );
  const back = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { target } = event;

      if (
        target instanceof Element &&
        target.closest('input, textarea, [contenteditable="true"]')
      ) {
        return;
      }
      if (event.key === 'ArrowRight') next();
      else if (event.key === 'ArrowLeft') back();
    };

    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, [next, back]);

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain narrow-scrollbar">
        <div className="dp-yy-pad dp-yy-stage">
          <section className="dp-yy-panel" aria-roledescription="slide">
            <button
              type="button"
              className="dp-sim-window dp-yy-window"
              onClick={isLast ? onShowAll : next}
              aria-label={isLast ? t('showAll') : t('next')}
            >
              <CallPicture call={call} />
            </button>
            <div className="dp-sim-caption dp-yy-bar">
              <CallCaption call={call} />
            </div>
            <div
              className="dp-sim-progress h-[3px] shrink-0"
              aria-hidden="true"
            >
              <i
                style={{ width: `${((current + 1) / calls.length) * 100}%` }}
              />
            </div>
          </section>

          <div className="dp-yy-lines" aria-live="polite">
            {call.lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          {isLast && owner && <ProfileSwitch recap={recap} />}
        </div>
      </div>

      <div className="dp-yy-nav">
        <Button
          variant="surface"
          size="lg"
          onClick={back}
          disabled={current === 0}
          aria-label={t('back')}
          Icon={<ChevronLeft className="size-5 flex-none" />}
        />
        <span className="dp-yy-count">
          {t('progress', { index: current + 1, total: calls.length })}
        </span>
        {isLast && owner && <ShareButton year={recap.year} />}
        {isLast && !owner && <span />}
        {!isLast && (
          <Button
            variant="surface"
            size="lg"
            className="dp-yy-next"
            onClick={next}
          >
            {t('next')}
            <ChevronRight className="size-5 flex-none" aria-hidden />
          </Button>
        )}
      </div>
    </>
  );
};

const CallList: React.FC<{ recap: YearRecap; owner: boolean }> = ({
  recap,
  owner,
}) => {
  const ctx = useCardContext();
  const extras = useCallExtras();
  const calls = useMemo(
    () => buildCalls(recap, ctx, extras),
    [recap, ctx, extras],
  );

  return (
    <div className="flex flex-col gap-5">
      <ol className="dp-yy-list">
        {calls.map((call) => (
          <li key={call.id} className="dp-yy-row">
            <div className="dp-sim-window dp-yy-thumb">
              <CallPicture call={call} still />
            </div>
            <div className="min-w-0">
              <p className="dp-yy-row-head">
                <CallCaption call={call} compact />
              </p>
              {call.lines.map((line) => (
                <p key={line} className="dp-yy-row-line">
                  {line}
                </p>
              ))}
            </div>
          </li>
        ))}
      </ol>
      {owner && (
        <>
          <ShareButton year={recap.year} />
          <ProfileSwitch recap={recap} />
        </>
      )}
    </div>
  );
};

export default YourYearModal;
