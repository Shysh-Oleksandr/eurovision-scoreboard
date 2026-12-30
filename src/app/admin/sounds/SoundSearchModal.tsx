import React, { useId, useState } from 'react';

import {
  choiceFromCandidate,
  choiceFromSound,
  type SoundChoice,
} from './choice';
import { MomentFilter, Pager, TabStatus, YearFilter } from './controls';
import { countText, lengthText, momentName, NEW_MOMENTS } from './names';

import {
  useAdminSoundLibraryQuery,
  useSoundCandidatesQuery,
} from '@/api/soundLibrary';
import Button from '@/components/common/Button';
import FramedModal from '@/components/common/Modal/FramedModal';
import {
  toggleSoundPreview,
  useStopPreviewOnUnmount,
} from '@/soundLibrary/previewPlayer';
import {
  RowAction,
  SOUND_LIST_CLASS,
  SOUND_META_CLASS,
  SOUND_ROW_CLASS,
  SOUND_TITLE_CLASS,
} from '@/soundLibrary/rows';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import Waveform from '@/soundLibrary/Waveform';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

type Source = 'library' | 'fans';

interface ResultRowProps {
  choice: SoundChoice;
  peaks?: number[];
  fans: number;
  onUse: () => void;
}

const ResultRow: React.FC<ResultRowProps> = ({
  choice,
  peaks,
  fans,
  onUse,
}) => {
  const previewId = `search:${choice.hash}`;

  return (
    <div className={SOUND_ROW_CLASS}>
      <RowAction
        decorative
        label={`Play ${choice.name}`}
        onClick={() => toggleSoundPreview(previewId, choice.url)}
      />
      <SoundPlayButton
        previewId={previewId}
        source={choice.url}
        label={`Play ${choice.name}`}
      />
      <div className="min-w-0 flex-1">
        <div className={SOUND_TITLE_CLASS}>{choice.name}</div>
        <div className={SOUND_META_CLASS}>
          {[lengthText(choice.durationMs), countText(fans, 'fan')]
            .filter(Boolean)
            .join(', ')}
        </div>
      </div>
      {peaks && (
        <Waveform
          peaks={peaks}
          previewId={previewId}
          source={choice.url}
          label={choice.name}
          className="w-[72px] flex-none 2cols:w-[180px]"
        />
      )}
      <Button
        variant="surface"
        size="md"
        className="!h-[44px] min-w-[64px] 2cols:!h-[38px]"
        onClick={onUse}
      >
        Use
      </Button>
    </div>
  );
};

interface SourceListProps {
  moment: ThemeSoundEventId;
  onUse: (choice: SoundChoice) => void;
}

const FILTERS_CLASS = 'mb-3 flex flex-wrap items-center gap-2.5';

const LibraryResults: React.FC<SourceListProps> = ({ moment, onUse }) => {
  const [filter, setFilter] = useState<{
    moment?: ThemeSoundEventId;
    year?: string;
  }>({ moment });
  const { data, isLoading } = useAdminSoundLibraryQuery();

  if (!data) return <TabStatus isLoading={isLoading} what="the library" />;

  const listed = data.sounds.filter((sound) => sound.status === 'listed');
  const found = listed.filter(
    (sound) =>
      (!filter.moment || sound.moments.includes(filter.moment)) &&
      (!filter.year || sound.label.year === filter.year),
  );

  return (
    <>
      <div className={FILTERS_CLASS}>
        <MomentFilter
          value={filter.moment}
          onChange={(value) => setFilter({ ...filter, moment: value })}
        />
        <YearFilter
          value={filter.year}
          years={[...new Set(listed.flatMap(({ label }) => label.year ?? []))]}
          onChange={(year) => setFilter({ ...filter, year })}
        />
      </div>
      <div className={SOUND_LIST_CLASS}>
        {found.map((sound) => (
          <ResultRow
            key={sound._id}
            choice={choiceFromSound(sound)}
            peaks={sound.peaks}
            fans={sound.fans}
            onUse={() => onUse(choiceFromSound(sound))}
          />
        ))}
        {found.length === 0 && (
          <p className={`${SOUND_META_CLASS} px-3 py-5`}>
            Nothing in the library matches.
          </p>
        )}
      </div>
    </>
  );
};

const FansResults: React.FC<SourceListProps> = ({ moment, onUse }) => {
  const [filter, setFilter] = useState<{
    moment?: ThemeSoundEventId;
    year?: string;
    page: number;
    // No fan has a sound for a new moment yet.
  }>({ moment: NEW_MOMENTS.has(moment) ? undefined : moment, page: 1 });
  const { data, isLoading } = useSoundCandidatesQuery({
    state: 'new',
    ...filter,
  });

  if (!data) return <TabStatus isLoading={isLoading} what="fans’ sounds" />;

  return (
    <>
      <div className={FILTERS_CLASS}>
        <MomentFilter
          value={filter.moment}
          onChange={(value) => setFilter({ ...filter, moment: value, page: 1 })}
        />
        <YearFilter
          value={filter.year}
          years={data.years}
          onChange={(year) => setFilter({ ...filter, year, page: 1 })}
        />
      </div>
      <div className={SOUND_LIST_CLASS}>
        {data.candidates.map((candidate) => (
          <ResultRow
            key={candidate.hash}
            choice={choiceFromCandidate(candidate)}
            peaks={candidate.peaks}
            fans={candidate.fans}
            onUse={() => onUse(choiceFromCandidate(candidate))}
          />
        ))}
        {data.candidates.length === 0 && (
          <p className={`${SOUND_META_CLASS} px-3 py-5`}>
            No fan has a sound here yet. Try any moment.
          </p>
        )}
      </div>
      <Pager
        page={data.page}
        totalPages={data.totalPages}
        onChange={(page) => setFilter({ ...filter, page })}
      />
    </>
  );
};

interface SoundSearchModalProps extends SourceListProps {
  onClose: () => void;
}

/** "Other sound": anything in the library, or any clip fans use. */
const SoundSearchModal: React.FC<SoundSearchModalProps> = ({
  moment,
  onUse,
  onClose,
}) => {
  const [source, setSource] = useState<Source>('library');
  const id = useId();

  useStopPreviewOnUnmount();

  const List = source === 'library' ? LibraryResults : FansResults;

  return (
    <FramedModal
      isOpen
      onClose={onClose}
      title={`${momentName(moment)}: another sound`}
      tabs={{
        items: [
          { value: 'library', label: 'Library' },
          { value: 'fans', label: 'Fans’ sounds' },
        ],
        value: source,
        onChange: setSource,
        placement: 'stack',
      }}
      overlayClassName="!z-[1003]"
      widthClassName="2cols:!w-[min(100%,760px)] 2cols:!max-w-[760px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[700px]"
    >
      <List key={`${id}-${source}`} moment={moment} onUse={onUse} />
    </FramedModal>
  );
};

export default SoundSearchModal;
