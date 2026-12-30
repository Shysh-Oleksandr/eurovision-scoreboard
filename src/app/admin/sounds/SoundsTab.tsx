import React, { useEffect, useRef, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import {
  LINK_CLASS,
  MomentFilter,
  Pager,
  StateFilter,
  TabStatus,
  toastError,
  useUndoToast,
  YearFilter,
} from './controls';
import {
  candidateName,
  countText,
  dateText,
  labelText,
  lengthText,
  momentName,
} from './names';
import { afterReview } from './review';

import { queryKeys } from '@/api/queryKeys';
import {
  useAddSoundMutation,
  useRefreshCandidatesMutation,
  useSkipSoundMutation,
  useSoundCandidatesQuery,
  useUpdateSoundMutation,
} from '@/api/soundLibrary';
import Button from '@/components/common/Button';
import { hasShortcutBlockingOverlay } from '@/hooks/useBackHandler';
import { bindingFromEvent } from '@/shortcuts/binding';
import { isEditableElement, shouldIgnoreShortcut } from '@/shortcuts/guard';
import {
  stopSoundPreview,
  toggleSoundPreview,
  useStopPreviewOnUnmount,
} from '@/soundLibrary/previewPlayer';
import {
  SOUND_LIST_CLASS,
  SOUND_META_CLASS,
  SOUND_ROW_CLASS,
  SOUND_TITLE_CLASS,
} from '@/soundLibrary/rows';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import Waveform from '@/soundLibrary/Waveform';
import type {
  CandidatesFilter,
  CandidatesResponse,
  CandidateState,
  SoundCandidate,
} from '@/types/soundLibraryAdmin';

const STATES = [
  { value: 'new', label: 'Not reviewed' },
  { value: 'added', label: 'Added' },
  { value: 'skipped', label: 'Skipped' },
] as const satisfies readonly {
  value: CandidatesFilter['state'];
  label: string;
}[];

/** Under this many rows left, the page fills up again from the next one. */
const REFILL_BELOW = 15;

const NUMBER_CLASS =
  'hidden w-[66px] flex-none text-right text-[13.5px] font-bold tabular-nums md:block';
const WAVE_CLASS =
  'w-[64px] flex-none md:w-auto md:max-w-[260px] md:flex-[1_1_200px]';
const ACTIONS_CLASS =
  'relative z-[1] flex flex-none justify-end gap-1.5 md:w-[146px]';

const previewId = (hash: string) => `candidate:${hash}`;

interface CandidateRowProps {
  candidate: SoundCandidate;
  isCurrent: boolean;
  isSimilar: boolean;
  isExpanded: boolean;
  onToggleSimilar: () => void;
  onSelect: () => void;
  children: React.ReactNode;
}

const CandidateRow: React.FC<CandidateRowProps> = ({
  candidate,
  isCurrent,
  isSimilar,
  isExpanded,
  onToggleSimilar,
  onSelect,
  children,
}) => {
  const { hash, similar, tag, peaks, durationMs, fans } = candidate;
  const name = candidateName(candidate);
  const id = previewId(hash);

  return (
    // The keys move between rows; a click only says where they start.
    <div
      data-hash={hash}
      aria-current={isCurrent || undefined}
      onClick={onSelect}
      className={`${SOUND_ROW_CLASS} flex-wrap scroll-my-4 md:min-h-[60px] md:flex-nowrap ${
        isCurrent
          ? 'bg-white/[0.06] shadow-[inset_0_0_0_1px_var(--accent)]'
          : ''
      }`}
    >
      <SoundPlayButton
        previewId={id}
        source={candidate.url}
        label={`Play ${name}`}
      />
      <div className="min-w-0 flex-[1_1_120px] md:flex-[1_1_200px]">
        <div className={SOUND_TITLE_CLASS}>{name}</div>
        <div className={SOUND_META_CLASS}>
          {candidate.moments
            .slice(0, 2)
            .map(({ moment, themes }) => `${momentName(moment)} ${themes}`)
            .join(', ')}
        </div>
        {similar.length > 0 && (
          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={onToggleSimilar}
            className={`${LINK_CLASS} py-[3px]`}
          >
            {isExpanded ? 'Hide ' : ''}
            {countText(similar.length, 'similar version')}
          </button>
        )}
        {isSimilar && (
          <div className="text-[12.5px] font-semibold text-accent">
            Similar version
            {candidate.state !== 'new' ? `, ${candidate.state}` : ''}
          </div>
        )}
        {tag && (
          <div className="break-words text-[12.5px] font-semibold leading-snug text-white/60">
            Tag: {tag}
          </div>
        )}
      </div>
      {peaks ? (
        <Waveform
          peaks={peaks}
          previewId={id}
          source={candidate.url}
          label={name}
          bars={60}
          className={WAVE_CLASS}
        />
      ) : (
        <span className={WAVE_CLASS} />
      )}
      <span className={NUMBER_CLASS}>{lengthText(durationMs)}</span>
      <span className={NUMBER_CLASS}>{fans.toLocaleString('en')}</span>
      <span className={NUMBER_CLASS}>
        {candidate.themes.toLocaleString('en')}
      </span>
      <span className={NUMBER_CLASS}>
        {candidate.contests.toLocaleString('en')}
      </span>
      {/* Phones: the numbers and the buttons share a second line. */}
      <div className="flex w-full items-center justify-between gap-2 pl-[52px] md:w-auto md:pl-0">
        <span className="text-[12.5px] font-semibold tabular-nums text-white/70 md:hidden">
          {[lengthText(durationMs), countText(fans, 'fan')]
            .filter(Boolean)
            .join(', ')}
        </span>
        <div className={ACTIONS_CLASS}>{children}</div>
      </div>
    </div>
  );
};

/** Every clip fans use, most used first: Add it to the library, or Skip it. */
const SoundsTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<CandidatesFilter>({
    state: 'new',
    page: 1,
  });
  const [currentHash, setCurrentHash] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [adding, setAdding] = useState<ReadonlySet<string>>(new Set());
  const listRef = useRef<HTMLDivElement>(null);
  const { data, isLoading, isPlaceholderData } =
    useSoundCandidatesQuery(filter);
  const add = useAddSoundMutation();
  const skip = useSkipSoundMutation();
  const update = useUpdateSoundMutation();
  const refresh = useRefreshCandidatesMutation();
  const undoToast = useUndoToast();

  useStopPreviewOnUnmount();

  const queryKey = queryKeys.moderation.soundCandidates({ ...filter });
  const refetch = () =>
    queryClient.invalidateQueries({
      queryKey: queryKeys.moderation.soundCandidatesAll(),
    });

  const changeFilter = (changes: Partial<CandidatesFilter>) => {
    setFilter({ ...filter, page: 1, ...changes });
    setCurrentHash(null);
    setExpanded(null);
    listRef.current?.scrollIntoView({ block: 'nearest' });
  };

  const rows = (data?.candidates ?? []).flatMap((candidate) => [
    { candidate, leader: null },
    ...(expanded === candidate.hash
      ? candidate.similar.flatMap((hash) =>
          data?.similar[hash]
            ? [{ candidate: data.similar[hash], leader: candidate.hash }]
            : [],
        )
      : []),
  ]);
  const currentIndex = Math.max(
    0,
    rows.findIndex((row) => row.candidate.hash === currentHash),
  );
  const current = rows[currentIndex]?.candidate;

  /** The next one that isn't on its way into the library already. */
  const moveOn = (hash: string) => {
    const from = rows.findIndex((row) => row.candidate.hash === hash);
    const isFree = ({ candidate }: (typeof rows)[number]) =>
      candidate.hash !== hash && !adding.has(candidate.hash);
    const next =
      rows.slice(from + 1).find(isFree) ??
      rows.slice(0, from).reverse().find(isFree);

    setCurrentHash(next?.candidate.hash ?? null);
  };

  const showDecision = (
    hash: string,
    state: CandidateState,
    librarySoundId?: string,
  ) =>
    queryClient.setQueryData<CandidatesResponse>(
      queryKey,
      (list) => list && afterReview(list, hash, state, librarySoundId),
    );

  const refill = () => {
    const list = queryClient.getQueryData<CandidatesResponse>(queryKey);

    if (
      list &&
      list.candidates.length < REFILL_BELOW &&
      list.total > list.candidates.length
    ) {
      void refetch();
    }
  };

  const onAdd = async (candidate: SoundCandidate) => {
    const { hash } = candidate;

    if (adding.has(hash)) return;

    stopSoundPreview();
    setAdding((set) => new Set(set).add(hash));
    moveOn(hash);
    try {
      const sound = await add.mutateAsync({ hash });

      showDecision(hash, 'added', sound._id);
      refill();
      undoToast(`${labelText(sound.label)} added`, async () => {
        await update.mutateAsync({ id: sound._id, status: 'removed' });
        await refetch();
      });
    } catch (error) {
      toastError(error, `Couldn’t add ${candidateName(candidate)}`);
    } finally {
      setAdding((set) => {
        const next = new Set(set);

        next.delete(hash);

        return next;
      });
    }
  };

  const onSkip = async (candidate: SoundCandidate) => {
    const { hash } = candidate;

    if (adding.has(hash)) return;

    stopSoundPreview();
    moveOn(hash);
    showDecision(hash, 'skipped');
    try {
      await skip.mutateAsync({ hash, skipped: true });
      refill();
      undoToast(`${candidateName(candidate)} skipped`, async () => {
        await skip.mutateAsync({ hash, skipped: false });
        await refetch();
        setCurrentHash(hash);
      });
    } catch (error) {
      toastError(error, `Couldn’t skip ${candidateName(candidate)}`);
      void refetch();
    }
  };

  /** From Added or Skipped, back to Not reviewed. */
  const onPutBack = async (candidate: SoundCandidate) => {
    const { hash, librarySoundId, state } = candidate;

    try {
      if (state === 'added' && librarySoundId) {
        await update.mutateAsync({ id: librarySoundId, status: 'removed' });
      } else {
        await skip.mutateAsync({ hash, skipped: false });
      }
      moveOn(hash);
      showDecision(hash, 'new');
      await refetch();
    } catch (error) {
      toastError(error, 'Couldn’t undo that');
    }
  };

  const onRefresh = async () => {
    try {
      await refresh.mutateAsync();
    } catch (error) {
      toastError(error, 'Couldn’t count again');
    }
  };

  const move = (step: 1 | -1) => {
    const hash = rows[currentIndex + step]?.candidate.hash;

    if (!hash) return;

    setCurrentHash(hash);
    // After the row is drawn as the current one.
    requestAnimationFrame(() =>
      listRef.current
        ?.querySelector(`[data-hash="${CSS.escape(hash)}"]`)
        ?.scrollIntoView({ block: 'nearest' }),
    );
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const binding = bindingFromEvent(event, false);

    if (
      !binding ||
      !current ||
      shouldIgnoreShortcut({
        event,
        binding,
        hasBlockingOverlay: hasShortcutBlockingOverlay(),
      })
    ) {
      return;
    }

    const run = {
      Space: () => toggleSoundPreview(previewId(current.hash), current.url),
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
      ...(current.state === 'new' && {
        A: () => void onAdd(current),
        S: () => void onSkip(current),
      }),
    }[binding];

    if (!run) return;

    event.preventDefault();
    // A button left focused by a click would take the next Space.
    const focused = document.activeElement;

    if (focused instanceof HTMLElement && !isEditableElement(focused)) {
      focused.blur();
    }
    run();
  };
  const onKeyDownRef = useRef(onKeyDown);

  useEffect(() => {
    onKeyDownRef.current = onKeyDown;
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDownRef.current(event);

    window.addEventListener('keydown', listener);

    return () => window.removeEventListener('keydown', listener);
  }, []);

  return (
    <div role="tabpanel" aria-label="Sounds">
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <MomentFilter
          value={filter.moment}
          onChange={(moment) => changeFilter({ moment })}
        />
        <YearFilter
          value={filter.year}
          years={data?.years ?? []}
          onChange={(year) => changeFilter({ year })}
        />
        <StateFilter
          value={filter.state}
          options={[...STATES]}
          onChange={(state) => changeFilter({ state })}
        />
        <div className="flex w-full items-center gap-3 text-[12.5px] font-semibold text-white/70 md:ml-auto md:w-auto">
          <span className="hidden lg:block">
            {filter.state === 'new'
              ? 'Space plays, A adds, S skips, ↑ ↓ move'
              : 'Space plays, ↑ ↓ move'}
          </span>
          {data?.countedAt && (
            <span className="mr-auto md:mr-0">
              Counted {dateText(data.countedAt)}
            </span>
          )}
          <Button
            variant="surface"
            size="md"
            className="!h-[44px] md:!h-[38px]"
            isLoading={refresh.isPending}
            onClick={onRefresh}
          >
            {refresh.isPending ? 'Counting…' : 'Count again'}
          </Button>
        </div>
      </div>
      {!data ? (
        <TabStatus isLoading={isLoading} what="the sounds" />
      ) : (
        <>
          <div
            aria-hidden="true"
            className="hidden gap-3 px-[13px] pb-[7px] text-[12.5px] font-bold text-white/70 md:flex"
          >
            <span className="w-[38px]" />
            <span className="flex-[1_1_200px]">
              {countText(data.total, 'sound')}
            </span>
            <span className="max-w-[260px] flex-[1_1_200px]" />
            {['Length', 'Fans', 'Themes', 'Contests'].map((title) => (
              <span key={title} className="w-[66px] text-right">
                {title}
              </span>
            ))}
            <span className="w-[146px]" />
          </div>
          <div
            ref={listRef}
            className={`${SOUND_LIST_CLASS} ${
              isPlaceholderData ? 'opacity-60' : ''
            }`}
          >
            {rows.map(({ candidate, leader }) => (
              <CandidateRow
                key={candidate.hash}
                candidate={leader ? { ...candidate, similar: [] } : candidate}
                isCurrent={candidate.hash === current?.hash}
                isSimilar={leader !== null}
                isExpanded={expanded === candidate.hash}
                onToggleSimilar={() =>
                  setExpanded(
                    expanded === candidate.hash ? null : candidate.hash,
                  )
                }
                onSelect={() => setCurrentHash(candidate.hash)}
              >
                {adding.has(candidate.hash) ? (
                  <span
                    role="status"
                    className="flex h-[38px] items-center text-[13px] font-bold text-white/70"
                  >
                    Adding…
                  </span>
                ) : candidate.state === 'new' ? (
                  <>
                    <Button
                      variant="surface"
                      size="md"
                      className="dp-act--quiet !h-[44px] md:!h-[38px]"
                      onClick={() => void onSkip(candidate)}
                    >
                      Skip
                    </Button>
                    <Button
                      variant="surface"
                      size="md"
                      className="!h-[44px] md:!h-[38px]"
                      onClick={() => void onAdd(candidate)}
                    >
                      Add
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="surface"
                    size="md"
                    aria-label={`Undo ${candidate.state}`}
                    className="dp-act--quiet !h-[44px] md:!h-[38px]"
                    onClick={() => void onPutBack(candidate)}
                  >
                    Undo
                  </Button>
                )}
              </CandidateRow>
            ))}
            {rows.length === 0 && (
              <p className={`${SOUND_META_CLASS} px-3 py-5`}>
                {filter.moment || filter.year
                  ? 'No sounds match the filters.'
                  : filter.state === 'new'
                  ? 'Every sound is reviewed.'
                  : 'Nothing here yet.'}
              </p>
            )}
          </div>
          <Pager
            page={data.page}
            totalPages={data.totalPages}
            onChange={(page) => changeFilter({ page })}
          />
        </>
      )}
    </div>
  );
};

export default SoundsTab;
