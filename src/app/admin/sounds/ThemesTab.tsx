import { ChevronRight, X } from 'lucide-react';
import React, { useState } from 'react';

import { Pager, TabStatus, toastError } from './controls';
import { addingText, countText, momentName } from './names';

import {
  type AddingProgress,
  useAdminSoundThemesQuery,
  useMakeSetFromThemeMutation,
} from '@/api/soundLibrary';
import Button from '@/components/common/Button';
import { toast } from '@/helpers/toast';
import { soundYearText } from '@/soundLibrary/labels';
import { useStopPreviewOnUnmount } from '@/soundLibrary/previewPlayer';
import {
  RowAction,
  SOUND_LIST_CLASS,
  SOUND_META_CLASS,
  SOUND_TITLE_CLASS,
  SoundChip,
} from '@/soundLibrary/rows';
import { THEME_SOUND_EVENTS } from '@/theme/themeSoundEvents';
import type { AdminSoundTheme } from '@/types/soundLibraryAdmin';

/** The first ones show their sounds right away. */
const OPEN_AT_START = 2;

interface ThemeRowProps {
  theme: AdminSoundTheme;
  startsOpen: boolean;
  /** "Making…" while its set is made. */
  making: string | null;
  isBusy: boolean;
  onMakeSet: () => void;
}

const ThemeRow: React.FC<ThemeRowProps> = ({
  theme,
  startsOpen,
  making,
  isBusy,
  onMakeSet,
}) => {
  const [open, setOpen] = useState(startsOpen);
  const sounds = [...theme.sounds].sort(
    (a, b) =>
      THEME_SOUND_EVENTS.indexOf(a.moment) -
      THEME_SOUND_EVENTS.indexOf(b.moment),
  );

  return (
    <div className="border-t border-hair first:border-t-0">
      <div className="relative flex min-h-[60px] items-center gap-3 px-3 py-2.5">
        <RowAction
          label={`Sounds in ${theme.name}`}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        />
        <ChevronRight
          className={`size-4 flex-none text-white/60 transition-transform ${
            open ? 'rotate-90' : ''
          }`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 className={`${SOUND_TITLE_CLASS} break-words`}>{theme.name}</h2>
          <p className={SOUND_META_CLASS}>
            Based on {soundYearText(theme.baseThemeYear)},{' '}
            {countText(theme.fans, 'fan')},{' '}
            {countText(theme.contests, 'contest')},{' '}
            {countText(theme.saves, 'save')}
          </p>
        </div>
        <span className={`${SOUND_META_CLASS} hidden md:block`}>
          {countText(sounds.length, 'sound')}
        </span>
        <Button
          variant="surface"
          size="md"
          className="!h-[44px] flex-none md:!h-[38px]"
          disabled={isBusy || sounds.every((sound) => sound.gone)}
          onClick={onMakeSet}
        >
          {making ?? 'Make a set'}
        </Button>
      </div>
      {open && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-3.5 gap-y-1 px-3 pb-3 md:grid-cols-[repeat(auto-fill,minmax(176px,1fr))]">
          {sounds.map(({ moment, url, gone }) =>
            gone ? (
              <div
                key={moment}
                className="flex min-h-[44px] items-center gap-2.5 text-[12.5px] font-semibold leading-tight text-white/70 2cols:min-h-[38px]"
              >
                <span className="grid size-[40px] flex-none place-items-center rounded-full border-[1.5px] border-dashed border-white/25 2cols:size-[32px]">
                  <X className="size-4" aria-hidden="true" />
                </span>
                {momentName(moment)}, file gone
              </div>
            ) : (
              <SoundChip
                key={moment}
                previewId={`theme:${theme._id}:${moment}`}
                source={url}
                name={momentName(moment)}
                playLabel={`Play ${momentName(moment)} of ${theme.name}`}
                onError={() => toast.error('That sound doesn’t play')}
              />
            ),
          )}
        </div>
      )}
    </div>
  );
};

/** Fans' public themes with sound: listen, and make a set from one. */
const ThemesTab: React.FC = () => {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAdminSoundThemesQuery(page);
  const makeSet = useMakeSetFromThemeMutation();
  const [adding, setAdding] = useState<AddingProgress | null>(null);

  useStopPreviewOnUnmount();

  const onMakeSet = async (theme: AdminSoundTheme) => {
    try {
      await makeSet.mutateAsync({ theme, onAdding: setAdding });
      toast.success('Set made. New sounds were added to the library.');
    } catch (error) {
      toastError(error, 'Couldn’t make the set');
    } finally {
      setAdding(null);
    }
  };

  return (
    <div role="tabpanel" aria-label="Themes">
      <p className={`${SOUND_META_CLASS} mb-3`}>
        Public themes with sound, by how many fans used them in a contest.
      </p>
      {!data ? (
        <TabStatus isLoading={isLoading} what="the themes" />
      ) : (
        <>
          <div className={SOUND_LIST_CLASS}>
            {data.themes.map((theme, index) => (
              <ThemeRow
                key={theme._id}
                theme={theme}
                startsOpen={data.page === 1 && index < OPEN_AT_START}
                making={
                  makeSet.isPending && makeSet.variables.theme._id === theme._id
                    ? addingText(adding) ?? 'Making…'
                    : null
                }
                isBusy={makeSet.isPending}
                onMakeSet={() => void onMakeSet(theme)}
              />
            ))}
          </div>
          <Pager
            page={data.page}
            totalPages={data.totalPages}
            onChange={setPage}
          />
        </>
      )}
    </div>
  );
};

export default ThemesTab;
