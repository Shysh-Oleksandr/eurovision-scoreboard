import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import MomentRow from './MomentRow';
import { SOUND_MAX_MB, soundFileProblem } from './soundFiles';
import SoundPickerModal from './SoundPickerModal';
import SoundSets from './SoundSets';
import {
  findUsedSet,
  slotsFromSet,
  type SoundSlotDraft,
  type SoundSlots,
} from './soundSlots';
import { useSoundStates } from './useSoundStates';

import { useSoundLibraryQuery } from '@/api/soundLibrary';
import { toastWithAction } from '@/components/common/ToastBody';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { toast } from '@/helpers/toast';
import { useQueryView } from '@/hooks/useQueryView';
import { SOUND_MOMENT_GROUPS } from '@/soundLibrary/moments';
import {
  stopSoundPreview,
  useStopPreviewOnUnmount,
} from '@/soundLibrary/previewPlayer';
import { SOUND_LIST_CLASS } from '@/soundLibrary/rows';
import { type ListedSet, listSets } from '@/soundLibrary/sets';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

interface SoundTabProps {
  slots: SoundSlots;
  onChange: React.Dispatch<React.SetStateAction<SoundSlots>>;
  baseThemeYear: string;
  /** Links the last save found gone from the library. */
  removedUrls: ReadonlySet<string>;
}

/** The theme editor's Sound tab: sound sets, then a sound for each moment. */
const SoundTab: React.FC<SoundTabProps> = ({
  slots,
  onChange,
  baseThemeYear,
  removedUrls,
}) => {
  const t = useTranslations('soundLibrary');
  const topRef = useRef<HTMLDivElement>(null);
  const query = useSoundLibraryQuery();
  const view = useQueryView(query);
  const library = query.data;
  const states = useSoundStates(slots, library, removedUrls);
  const [picking, setPicking] = useState<ThemeSoundEventId | null>(null);
  const undoToastRef = useRef<ReturnType<typeof toastWithAction> | null>(null);

  useStopPreviewOnUnmount();
  // Undo belongs to this screen: it goes away with it.
  useEffect(
    () => () => {
      if (undoToastRef.current !== null) toast.dismiss(undoToastRef.current);
    },
    [],
  );

  const soundsById = useMemo(
    () => new Map(library?.sounds.map((sound) => [sound._id, sound])),
    [library],
  );
  const sets = useMemo(() => {
    const all = listSets(library?.sets ?? [], soundsById, t('sets.untitled'));
    const isOwnYear = ({ set }: ListedSet) => set.year === baseThemeYear;

    return [...all.filter(isOwnYear), ...all.filter((s) => !isOwnYear(s))];
  }, [library, soundsById, baseThemeYear, t]);
  const used = useMemo(() => {
    const found = findUsedSet(
      slots,
      sets.map((item) => item.set),
      soundsById,
    );
    const item = sets.find(({ set }) => set === found?.set);

    return found && item ? { title: item.title, changed: found.changed } : null;
  }, [slots, sets, soundsById]);

  const problemCount = Object.values(states).filter((s) => s.problem).length;
  const onPlayError = () => toast.error(t('playFailed'));

  const setSlot = (
    moment: ThemeSoundEventId,
    slot: SoundSlotDraft | undefined,
  ) =>
    onChange((current) => {
      const next = { ...current };

      if (slot) next[moment] = slot;
      else delete next[moment];

      return next;
    });

  const onUseSet = (item: ListedSet) => {
    const before = slots;

    stopSoundPreview();
    onChange(slotsFromSet(item.set, soundsById));
    topRef.current?.scrollIntoView({ block: 'nearest' });
    undoToastRef.current = toastWithAction({
      message: t('sets.added', { set: item.title }),
      action: t('undo'),
      doneLabel: t('undone'),
      onAction: () => onChange(before),
    });
  };

  const onDropFile = (moment: ThemeSoundEventId, file: File) => {
    const problem = soundFileProblem(file);

    if (problem) {
      toast.error(t(`own.${problem}`, { size: SOUND_MAX_MB }));

      return;
    }

    stopSoundPreview();
    setSlot(moment, { url: '', file, delayMs: slots[moment]?.delayMs });
  };

  // Nothing in the library yet: the moments and own files are the whole tab.
  const hasSets = view !== 'ready' || sets.length > 0;

  return (
    <div ref={topRef} className="pb-4 text-white">
      {problemCount > 0 && (
        <p
          role="status"
          className="mb-3 flex items-center gap-2.5 text-[13px] font-semibold leading-snug"
        >
          <TriangleAlert
            className="size-[18px] flex-none text-accent"
            aria-hidden="true"
          />
          {t('problems.count', { count: problemCount })}
        </p>
      )}
      {hasSets && (
        <SoundSets
          sets={sets}
          hasSounds={Object.keys(slots).length > 0}
          used={used}
          notice={
            view === 'ready' ? undefined : (
              <QueryNotice
                view={view}
                onRetry={() => void query.refetch()}
                offlineMessage={t('offline')}
                className="min-h-[170px] justify-center py-10"
              />
            )
          }
          onUse={onUseSet}
          onPlayError={onPlayError}
        />
      )}
      {SOUND_MOMENT_GROUPS.map(({ id, moments }, index) => (
        <section key={id} className={hasSets || index > 0 ? 'mt-5' : ''}>
          <h3 className="mb-[7px] text-[13px] font-bold text-white/70">
            {t(`groups.${id}`)}
          </h3>
          <div className={SOUND_LIST_CLASS}>
            {moments.map((moment) => (
              <MomentRow
                key={moment}
                moment={moment}
                slot={slots[moment]}
                state={states[moment]}
                onPick={() => {
                  stopSoundPreview();
                  setPicking(moment);
                }}
                onDropFile={(file) => onDropFile(moment, file)}
                onPlayError={onPlayError}
              />
            ))}
          </div>
        </section>
      ))}
      {picking && (
        <SoundPickerModal
          moment={picking}
          slot={slots[picking]}
          state={states[picking]}
          onChange={(slot) => setSlot(picking, slot)}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  );
};

export default SoundTab;
