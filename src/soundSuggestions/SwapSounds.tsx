import { Plus, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import SuggestDialog, { DIALOG_HINT_CLASS } from './SuggestDialog';
import SwapPicker from './SwapPicker';
import { useSendSuggestion } from './useSendSuggestion';

import { soundErrorCode, useSoundLibraryQuery } from '@/api/soundLibrary';
import {
  suggestionErrorKey,
  useSoundSuggestionCheckQuery,
  useUploadSuggestedSoundMutation,
} from '@/api/soundSuggestions';
import Button from '@/components/common/Button';
import type { SoundSlotDraft } from '@/components/setup/widgets-section/custom-themes/sounds/soundSlots';
import { toast } from '@/helpers/toast';
import {
  formatSoundLength,
  soundLabelUnderMoment,
  soundYearText,
} from '@/soundLibrary/labels';
import { stopSoundPreview } from '@/soundLibrary/previewPlayer';
import {
  SOUND_LIST_CLASS,
  SOUND_META_CLASS,
  SOUND_ROW_CLASS,
  SOUND_TITLE_CLASS,
} from '@/soundLibrary/rows';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import { useSoundTexts } from '@/soundLibrary/useSoundTexts';
import { useOfficialSoundsStore } from '@/theme/sound/officialSoundsStore';
import {
  THEME_SOUND_EVENTS,
  type ThemeSoundEventId,
} from '@/theme/themeSoundEvents';
import type { LibrarySound } from '@/types/soundLibrary';

type Change =
  | { kind: 'library'; sound: LibrarySound }
  | { kind: 'file'; file: File; hash: string; durationMs: number };

type Changes = Partial<Record<ThemeSoundEventId, Change>>;

/** What the server knows it by. */
const idOf = (change: Change) =>
  change.kind === 'library' ? change.sound._id : change.hash;

/**
 * Single sounds of an official theme swapped for others: from the library,
 * or a file of the fan's own, which goes up as soon as it's chosen.
 */
const SwapSounds: React.FC<{ officialId: string }> = ({ officialId }) => {
  const t = useTranslations('soundSuggestions');
  const tSounds = useTranslations('soundLibrary');
  const { momentName } = useSoundTexts();
  const { data: library } = useSoundLibraryQuery();
  const live = useOfficialSoundsStore(
    (state) => state.themes?.[officialId]?.sounds,
  );
  const [changes, setChanges] = useState<Changes>({});
  const [picking, setPicking] = useState<ThemeSoundEventId | null>(null);
  /** The moment whose file is on its way. */
  const [uploading, setUploading] = useState<ThemeSoundEventId | null>(null);
  const upload = useUploadSuggestedSoundMutation();
  const { send, isSending } = useSendSuggestion();

  const byUrl = useMemo(
    () => new Map(library?.sounds.map((sound) => [sound.url, sound])),
    [library],
  );
  // The theme's own moments first, in the show's order, then the silent ones.
  const moments = useMemo(
    () => [
      ...THEME_SOUND_EVENTS.filter((moment) => live?.[moment]),
      ...THEME_SOUND_EVENTS.filter((moment) => !live?.[moment]),
    ],
    [live],
  );
  const changed = THEME_SOUND_EVENTS.filter((moment) => changes[moment]);
  const input = useMemo(() => {
    const ids = Object.entries(changes).map(([moment, change]) => [
      moment,
      idOf(change),
    ]);

    return ids.length > 0
      ? { themeId: officialId, changes: Object.fromEntries(ids) }
      : null;
  }, [changes, officialId]);
  const { data: check } = useSoundSuggestionCheckQuery(input);
  const lateMs = new Map(
    check?.warnings.map(({ moment, loudestMs }) => [moment, loudestMs]),
  );

  const change = (moment: ThemeSoundEventId, next?: Change) => {
    stopSoundPreview();
    setChanges((before) => {
      const after = { ...before };
      // The one it has now is no change.
      const isNew =
        next &&
        !(next.kind === 'library' && next.sound.url === live?.[moment]?.url);

      if (isNew) after[moment] = next;
      else delete after[moment];

      return after;
    });
  };

  const uploadFile = async (moment: ThemeSoundEventId, file: File) => {
    setUploading(moment);
    try {
      change(moment, {
        kind: 'file',
        file,
        ...(await upload.mutateAsync(file)),
      });
    } catch (error) {
      toast.error(t(`errors.${suggestionErrorKey(soundErrorCode(error))}`));
    } finally {
      setUploading(null);
    }
  };

  const onPick = (
    moment: ThemeSoundEventId,
    { file, librarySoundId }: SoundSlotDraft,
  ) => {
    const sound = library?.sounds.find(({ _id }) => _id === librarySoundId);

    setPicking(null);
    if (file) void uploadFile(moment, file);
    else if (sound) change(moment, { kind: 'library', sound });
  };

  /** What plays at the moment with the changes, and its words. */
  const soundAt = (moment: ThemeSoundEventId) => {
    const next = changes[moment];

    if (next?.kind === 'file') {
      return {
        source: next.file,
        words: [next.file.name, formatSoundLength(next.durationMs)],
      };
    }

    const url = next?.sound.url ?? live?.[moment]?.url;
    const sound = next?.sound ?? byUrl.get(url ?? '');

    return {
      source: url,
      words: sound
        ? [
            soundLabelUnderMoment(sound.label, moment, momentName),
            formatSoundLength(sound.durationMs),
          ]
        : [],
    };
  };

  return (
    <>
      <SuggestDialog
        title={t('swap.title', { theme: soundYearText(officialId) })}
        hint={t('swap.hint')}
        canAct={!!input && uploading === null}
        isBusy={isSending}
        onAction={() => input && void send(input)}
      >
        <div className={`mt-3.5 ${SOUND_LIST_CLASS}`}>
          {moments.map((moment) => {
            const { source, words } = soundAt(moment);
            const isChanged = !!changes[moment];
            const isUploading = uploading === moment;
            const loudestMs = isChanged ? lateMs.get(moment) : undefined;
            const name = momentName(moment);

            return (
              <div key={moment} className={`${SOUND_ROW_CLASS} flex-wrap`}>
                {source ? (
                  <SoundPlayButton
                    previewId={`swap:${moment}`}
                    source={source}
                    label={tSounds('play', { name })}
                    onError={() => toast.error(tSounds('playFailed'))}
                  />
                ) : (
                  <span className="grid size-[42px] flex-none place-items-center rounded-full border-[1.5px] border-dashed border-white/25 text-white/60 2cols:size-[38px]">
                    <Plus className="size-4" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className={SOUND_TITLE_CLASS}>{name}</div>
                  <div
                    aria-live="polite"
                    className={`${SOUND_META_CLASS} [overflow-wrap:anywhere]`}
                  >
                    {isUploading
                      ? t('swap.uploading')
                      : source
                      ? [isChanged && t('swap.changed'), ...words]
                          .filter(Boolean)
                          .join(', ')
                      : tSounds('row.noSound')}
                  </div>
                </div>
                <Button
                  variant="surface"
                  size="md"
                  className="!h-[44px] flex-none 2cols:!h-[38px]"
                  isLoading={isUploading}
                  disabled={uploading !== null}
                  aria-label={
                    isChanged
                      ? t('swap.undoFor', { moment: name })
                      : source
                      ? tSounds('row.change', { moment: name })
                      : tSounds('row.choose', { moment: name })
                  }
                  onClick={() => {
                    if (isChanged) change(moment);
                    else {
                      stopSoundPreview();
                      setPicking(moment);
                    }
                  }}
                >
                  {isChanged
                    ? tSounds('undo')
                    : source
                    ? t('swap.change')
                    : t('swap.choose')}
                </Button>
                {loudestMs !== undefined && (
                  <p className="flex w-full gap-2 pb-0.5 text-[12.5px] font-semibold leading-snug">
                    <TriangleAlert
                      className="size-4 flex-none text-accent"
                      aria-hidden="true"
                    />
                    {t('theme.late', {
                      moment: name,
                      seconds: Math.round(loudestMs / 1000),
                    })}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <p className={`mt-3.5 ${DIALOG_HINT_CLASS}`}>
          {changed.some((moment) => changes[moment]?.kind === 'file')
            ? t('swap.creditFile')
            : t('swap.credit')}
        </p>
      </SuggestDialog>
      {picking && (
        <SwapPicker
          moment={picking}
          currentUrl={live?.[picking]?.url}
          onUse={(slot) => onPick(picking, slot)}
          onClose={() => {
            stopSoundPreview();
            setPicking(null);
          }}
        />
      )}
    </>
  );
};

export default SwapSounds;
