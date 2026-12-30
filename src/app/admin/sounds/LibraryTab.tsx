import { MoreHorizontal } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  MomentFilter,
  StateFilter,
  TabStatus,
  toastError,
  useUndoToast,
  YearFilter,
} from './controls';
import { countText, labelText, lengthText, momentName } from './names';
import SetEditModal from './SetEditModal';
import SoundEditModal from './SoundEditModal';

import {
  fetchSoundImpact,
  useAdminSoundLibraryQuery,
  useBlockSoundMutation,
  useUpdateSoundMutation,
} from '@/api/soundLibrary';
import AnchoredMenu from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { soundYearText } from '@/soundLibrary/labels';
import { useStopPreviewOnUnmount } from '@/soundLibrary/previewPlayer';
import {
  SOUND_LIST_CLASS,
  SOUND_META_CLASS,
  SOUND_ROW_CLASS,
  SOUND_TITLE_CLASS,
  SoundSetRow,
} from '@/soundLibrary/rows';
import { listSets } from '@/soundLibrary/sets';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import Waveform from '@/soundLibrary/Waveform';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import type { SoundSet } from '@/types/soundLibrary';
import type { AdminSound, AdminSoundStatus } from '@/types/soundLibraryAdmin';

const STATUSES: { value: AdminSoundStatus; label: string }[] = [
  { value: 'listed', label: 'In the library' },
  { value: 'removed', label: 'Removed' },
  { value: 'blocked', label: 'Removed everywhere' },
];

const EMPTY_TEXT: Record<AdminSoundStatus, string> = {
  listed: 'No sounds in the library yet. Add some from Sounds.',
  removed: 'Nothing was removed from the library.',
  blocked: 'Nothing was removed everywhere.',
};

const SECTION_TITLE_CLASS = 'text-[17px] font-extrabold tracking-[-0.02em]';
const NUMBER_CLASS =
  'hidden w-[66px] flex-none text-right text-[13.5px] font-bold tabular-nums md:block';

interface LibraryRowProps {
  sound: AdminSound;
  onEdit: () => void;
  onRemove: () => void;
  onPutBack: () => void;
  onRemoveEverywhere: () => void;
}

const LibraryRow: React.FC<LibraryRowProps> = ({
  sound,
  onEdit,
  onRemove,
  onPutBack,
  onRemoveEverywhere,
}) => {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const name = labelText(sound.label);
  const previewId = `library:${sound._id}`;

  return (
    <div className={`${SOUND_ROW_CLASS} md:min-h-[60px]`}>
      <SoundPlayButton
        previewId={previewId}
        source={sound.url}
        label={`Play ${name}`}
        onError={() => toast.error('That sound doesn’t play')}
      />
      <div className="min-w-0 flex-[1_1_120px] md:flex-[1_1_240px]">
        <div className={`${SOUND_TITLE_CLASS} break-words`}>{name}</div>
        <div className={SOUND_META_CLASS}>
          {sound.moments.map(momentName).join(', ')}
        </div>
        <div className={`${SOUND_META_CLASS} md:hidden`}>
          {lengthText(sound.durationMs)}, {countText(sound.fans, 'fan')}
        </div>
      </div>
      <Waveform
        peaks={sound.peaks}
        previewId={previewId}
        source={sound.url}
        label={name}
        bars={36}
        className="hidden w-[112px] flex-none 2cols:block lg:w-[220px]"
      />
      <span className={NUMBER_CLASS}>{lengthText(sound.durationMs)}</span>
      <span className={NUMBER_CLASS}>{sound.fans.toLocaleString('en')}</span>
      {sound.status !== 'blocked' && (
        <div className="flex flex-none gap-1.5 md:w-[146px] md:justify-end">
          <Button
            variant="surface"
            size="md"
            className="!h-[44px] md:!h-[38px]"
            onClick={onEdit}
          >
            Edit
          </Button>
          {/* A wrapper to anchor the menu to: Button takes no ref. */}
          <span
            onClickCapture={(event) =>
              setMenuAnchor(menuAnchor ? null : event.currentTarget)
            }
          >
            <Button
              variant="surface"
              size="md"
              className="dp-act--quiet !h-[44px] md:!h-[38px]"
              aria-label={`More for ${name}`}
              Icon={<MoreHorizontal className="size-5" aria-hidden="true" />}
            />
          </span>
          <AnchoredMenu
            open={menuAnchor !== null}
            anchor={menuAnchor}
            onClose={() => setMenuAnchor(null)}
            placement="bottom-end"
            ariaLabel={`More for ${name}`}
            items={[
              sound.status === 'listed'
                ? {
                    label: 'Remove from library',
                    description: 'Themes and sets that have it keep it',
                    onClick: onRemove,
                  }
                : { label: 'Put back in the library', onClick: onPutBack },
              {
                label: 'Remove everywhere',
                description: 'Silent in every theme that has it',
                variant: 'danger',
                onClick: onRemoveEverywhere,
              },
            ]}
          />
        </div>
      )}
    </div>
  );
};

/** What's in the library: the sounds, then the sets made of them. */
const LibraryTab: React.FC = () => {
  const { data, isLoading } = useAdminSoundLibraryQuery();
  const update = useUpdateSoundMutation();
  const block = useBlockSoundMutation();
  const undoToast = useUndoToast();
  const { confirm } = useConfirmation();
  const [status, setStatus] = useState<AdminSoundStatus>('listed');
  const [moment, setMoment] = useState<ThemeSoundEventId>();
  const [year, setYear] = useState<string>();
  const [openSet, setOpenSet] = useState<string | null>(null);
  const [editedSound, setEditedSound] = useState<AdminSound | null>(null);
  const [editedSet, setEditedSet] = useState<SoundSet | 'new' | null>(null);

  useStopPreviewOnUnmount();

  const soundsById = useMemo(
    () => new Map(data?.sounds.map((sound) => [sound._id, sound])),
    [data],
  );
  const sets = useMemo(
    () => listSets(data?.sets ?? [], soundsById, 'Set'),
    [data, soundsById],
  );

  if (!data) return <TabStatus isLoading={isLoading} what="the library" />;

  const ofStatus = data.sounds.filter((sound) => sound.status === status);
  const sounds = ofStatus.filter(
    (sound) =>
      (!moment || sound.moments.includes(moment)) &&
      (!year || sound.label.year === year),
  );

  const setSoundStatus = async (
    sound: AdminSound,
    next: 'listed' | 'removed',
  ) => {
    try {
      await update.mutateAsync({ id: sound._id, status: next });
      undoToast(
        next === 'removed'
          ? `${labelText(sound.label)} removed from the library`
          : `${labelText(sound.label)} is back in the library`,
        () =>
          update.mutateAsync({
            id: sound._id,
            status: next === 'removed' ? 'listed' : 'removed',
          }),
      );
    } catch (error) {
      toastError(error, 'Couldn’t change the sound');
    }
  };

  const onRemoveEverywhere = async (sound: AdminSound) => {
    const name = labelText(sound.label);

    try {
      const impact = await fetchSoundImpact(sound.hash);
      const official = impact.officialThemes.map(soundYearText).join(', ');

      confirm({
        key: 'sound-remove-everywhere',
        type: 'danger',
        title: `Remove “${name}” everywhere?`,
        description: [
          `${countText(impact.themes, 'theme')} by ${countText(
            impact.fans,
            'fan',
          )} lose it, played in ${countText(impact.contests, 'contest')}.`,
          official && `Official themes that lose it: ${official}.`,
          'It applies at once, to live themes and to fans’ own identical files. The file can’t be uploaded again.',
        ]
          .filter(Boolean)
          .join(' '),
        confirmText: 'Remove everywhere',
        onConfirm: async () => {
          try {
            const { themes } = await block.mutateAsync(sound.hash);

            toast.success(`${name} removed from ${countText(themes, 'theme')}`);
          } catch (error) {
            toastError(error, 'Couldn’t remove the sound');
          }
        },
      });
    } catch (error) {
      toastError(error, 'Couldn’t check which themes have it');
    }
  };

  return (
    <div role="tabpanel" aria-label="Library" className="space-y-8">
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className={SECTION_TITLE_CLASS}>Sets</h2>
          <Button
            variant="surface"
            size="md"
            className="!h-[44px] md:!h-[38px]"
            onClick={() => setEditedSet('new')}
          >
            New set
          </Button>
        </div>
        {sets.length === 0 ? (
          <p className={SOUND_META_CLASS}>
            No sets yet. Make one from a theme, or here from library sounds.
          </p>
        ) : (
          <div className={SOUND_LIST_CLASS}>
            {sets.map((item) => (
              <SoundSetRow
                key={item.set._id}
                item={item}
                meta={countText(item.sounds.length, 'sound')}
                open={openSet === item.set._id}
                onToggle={() =>
                  setOpenSet(openSet === item.set._id ? null : item.set._id)
                }
                toggleLabel={`Sounds in ${item.title}`}
                playLabel={`Play the ${item.title} set`}
                momentName={momentName}
                momentPlayLabel={(m) =>
                  `Play ${momentName(m)} of ${item.title}`
                }
                onError={() => toast.error('That sound doesn’t play')}
              >
                <Button
                  variant="surface"
                  size="md"
                  className="z-[1] !h-[44px] flex-none md:!h-[38px]"
                  onClick={() => setEditedSet(item.set)}
                >
                  Edit
                </Button>
              </SoundSetRow>
            ))}
          </div>
        )}
      </section>
      <section>
        <h2 className={`${SECTION_TITLE_CLASS} mb-3`}>Sounds</h2>
        <div className="mb-3 flex flex-wrap items-center gap-2.5">
          <MomentFilter value={moment} onChange={setMoment} />
          <YearFilter
            value={year}
            years={[
              ...new Set(ofStatus.flatMap(({ label }) => label.year ?? [])),
            ]}
            onChange={setYear}
          />
          <StateFilter
            value={status}
            options={STATUSES}
            onChange={(next) => {
              setStatus(next);
              setYear(undefined);
            }}
          />
          <span className="w-full text-[13px] font-bold text-white/70 md:ml-auto md:w-auto">
            {countText(sounds.length, 'sound')}
          </span>
        </div>
        <div
          aria-hidden="true"
          className="hidden gap-3 px-[13px] pb-[7px] text-[12.5px] font-bold text-white/70 md:flex"
        >
          <span className="w-[38px]" />
          <span className="flex-1">Sound</span>
          <span className="w-[66px] text-right">Length</span>
          <span className="w-[66px] text-right">Fans</span>
          {status !== 'blocked' && <span className="w-[146px]" />}
        </div>
        <div className={SOUND_LIST_CLASS}>
          {sounds.map((sound) => (
            <LibraryRow
              key={sound._id}
              sound={sound}
              onEdit={() => setEditedSound(sound)}
              onRemove={() => void setSoundStatus(sound, 'removed')}
              onPutBack={() => void setSoundStatus(sound, 'listed')}
              onRemoveEverywhere={() => void onRemoveEverywhere(sound)}
            />
          ))}
          {sounds.length === 0 && (
            <p className={`${SOUND_META_CLASS} px-3 py-5`}>
              {ofStatus.length > 0
                ? 'No sounds match the filters.'
                : EMPTY_TEXT[status]}
            </p>
          )}
        </div>
      </section>
      {editedSound && (
        <SoundEditModal
          sound={editedSound}
          onClose={() => setEditedSound(null)}
        />
      )}
      {editedSet && (
        <SetEditModal
          set={editedSet === 'new' ? null : editedSet}
          title={
            sets.find((item) => item.set === editedSet)?.title ?? 'New set'
          }
          soundsById={soundsById}
          onClose={() => setEditedSet(null)}
        />
      )}
    </div>
  );
};

export default LibraryTab;
