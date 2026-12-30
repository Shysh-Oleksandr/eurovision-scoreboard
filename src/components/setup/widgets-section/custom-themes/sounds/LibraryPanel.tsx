import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import { isSameSound, slotFromSound, type SoundSlotDraft } from './soundSlots';

import { useSoundLibraryQuery } from '@/api/soundLibrary';
import Button from '@/components/common/Button';
import CaptionSelect from '@/components/common/CaptionSelect';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { toast } from '@/helpers/toast';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useQueryView } from '@/hooks/useQueryView';
import {
  compareSoundYears,
  formatSoundLength,
  soundYearText,
} from '@/soundLibrary/labels';
import { toggleSoundPreview } from '@/soundLibrary/previewPlayer';
import {
  RowAction,
  SOUND_LIST_CLASS,
  SOUND_META_CLASS,
  SOUND_ROW_CLASS,
  SOUND_TITLE_CLASS,
} from '@/soundLibrary/rows';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import { useSoundTexts } from '@/soundLibrary/useSoundTexts';
import Waveform from '@/soundLibrary/Waveform';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import type { LibrarySound } from '@/types/soundLibrary';

interface LibrarySoundRowProps {
  sound: LibrarySound;
  isInUse: boolean;
  isWide: boolean;
  onUse: () => void;
}

const LibrarySoundRow: React.FC<LibrarySoundRowProps> = ({
  sound,
  isInUse,
  isWide,
  onUse,
}) => {
  const t = useTranslations('soundLibrary');
  const { labelText } = useSoundTexts();
  const name = labelText(sound.label);
  const previewId = `sound:${sound._id}`;
  const length = formatSoundLength(sound.durationMs);
  const onError = () => toast.error(t('playFailed'));

  return (
    <div className={SOUND_ROW_CLASS}>
      <RowAction
        decorative
        label={t('play', { name })}
        onClick={() => toggleSoundPreview(previewId, sound.url, onError)}
      />
      <SoundPlayButton
        previewId={previewId}
        source={sound.url}
        label={t('play', { name })}
        onError={onError}
      />
      <div className="pointer-events-none min-w-0 flex-1">
        <div className={SOUND_TITLE_CLASS}>{name}</div>
        <div className={SOUND_META_CLASS}>
          {isWide
            ? sound.fans > 0 && t('picker.usedBy', { count: sound.fans })
            : [
                length,
                sound.fans > 0 && t('picker.fans', { count: sound.fans }),
              ]
                .filter(Boolean)
                .join(', ')}
        </div>
      </div>
      <Waveform
        peaks={sound.peaks}
        previewId={previewId}
        source={sound.url}
        label={name}
        onError={onError}
        bars={isWide ? 60 : 24}
        className="w-[72px] flex-none 2cols:w-auto 2cols:flex-[1.4]"
      />
      <span className="hidden w-[44px] flex-none text-right text-[13px] font-semibold tabular-nums text-white/70 2cols:block">
        {length}
      </span>
      {isInUse ? (
        <span
          role="img"
          aria-label={t('picker.isInUse')}
          className="grid w-[64px] flex-none place-items-center text-accent"
        >
          <Check className="size-[18px]" aria-hidden="true" />
        </span>
      ) : (
        <Button
          variant="surface"
          size="md"
          className="z-[1] !h-[44px] min-w-[64px] flex-none 2cols:!h-[38px]"
          aria-label={t('picker.use', { name })}
          onClick={onUse}
        >
          {t('use')}
        </Button>
      )}
    </div>
  );
};

interface LibraryPanelProps {
  moment: ThemeSoundEventId;
  slot?: SoundSlotDraft;
  /** The moment's sound now, over the list. */
  inUse: React.ReactNode;
  onUse: (slot: SoundSlotDraft) => void;
}

/** The library's sounds for the moment, most used first. */
const LibraryPanel: React.FC<LibraryPanelProps> = ({
  moment,
  slot,
  inUse,
  onUse,
}) => {
  const t = useTranslations('soundLibrary');

  const { momentName } = useSoundTexts();
  const isWide = useMediaQuery('(min-width: 576px)');
  const query = useSoundLibraryQuery();
  const view = useQueryView(query);
  const [isAnyMoment, setIsAnyMoment] = useState(false);
  const [year, setYear] = useState('');

  const suited = useMemo(
    () =>
      (query.data?.sounds ?? []).filter(
        (sound) =>
          !sound.removed && (isAnyMoment || sound.moments.includes(moment)),
      ),
    [query.data, isAnyMoment, moment],
  );
  // Only years with a sound to show.
  const years = useMemo(
    () =>
      [...new Set(suited.flatMap(({ label }) => label.year ?? []))].sort(
        compareSoundYears,
      ),
    [suited],
  );
  const shownYear = years.includes(year) ? year : '';
  const sounds = suited.filter(
    ({ label }) => !shownYear || label.year === shownYear,
  );

  if (view !== 'ready') {
    return (
      <>
        {inUse}
        <QueryNotice
          view={view}
          onRetry={() => void query.refetch()}
          offlineMessage={t('offline')}
        />
      </>
    );
  }

  return (
    <div>
      {inUse}
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <CaptionSelect
          caption={t('picker.year')}
          className="!min-w-0 flex-1 2cols:!min-w-[150px] 2cols:flex-none"
          value={shownYear}
          options={[
            { value: '', label: t('picker.anyYear') },
            ...years.map((value) => ({
              value,
              label: soundYearText(value),
            })),
          ]}
          onChange={setYear}
        />
        <CaptionSelect
          caption={t('picker.madeFor')}
          className="!min-w-0 flex-1 2cols:!min-w-[150px] 2cols:flex-none"
          value={isAnyMoment ? 'any' : 'moment'}
          options={[
            { value: 'moment', label: momentName(moment) },
            { value: 'any', label: t('picker.anyMoment') },
          ]}
          onChange={(value) => setIsAnyMoment(value === 'any')}
        />
        {sounds.length > 0 && (
          <span className="w-full text-[13px] font-bold text-white/70 2cols:ml-auto 2cols:w-auto">
            {t('picker.count', { count: sounds.length })}
          </span>
        )}
      </div>
      {sounds.length > 0 ? (
        <div className={SOUND_LIST_CLASS}>
          {sounds.map((sound) => (
            <LibrarySoundRow
              key={sound._id}
              sound={sound}
              isInUse={!!slot && isSameSound(slot, sound)}
              isWide={isWide}
              onUse={() => onUse(slotFromSound(sound))}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="text-[13px] font-semibold text-white/70">
            {isAnyMoment ? t('picker.empty') : t('picker.emptyMoment')}
          </p>
          {!isAnyMoment && (query.data?.sounds.length ?? 0) > 0 && (
            <Button
              variant="surface"
              size="md"
              onClick={() => setIsAnyMoment(true)}
            >
              {t('picker.showAnyMoment')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

export default LibraryPanel;
