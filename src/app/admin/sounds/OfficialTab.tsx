import { ChevronLeft } from 'lucide-react';
import React, { useState } from 'react';

import { choiceFromCandidate, refOf, type SoundChoice } from './choice';
import { LINK_CLASS, TabStatus, toastError } from './controls';
import {
  addingText,
  countText,
  dateText,
  lengthText,
  momentName,
  NEW_MOMENTS,
} from './names';
import SoundSearchModal from './SoundSearchModal';

import {
  type AddingProgress,
  useApproveOfficialSoundsMutation,
  useOfficialSoundsDraftQuery,
  useOfficialSoundsListQuery,
} from '@/api/soundLibrary';
import Button from '@/components/common/Button';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { soundYearText } from '@/soundLibrary/labels';
import { useStopPreviewOnUnmount } from '@/soundLibrary/previewPlayer';
import { SOUND_META_CLASS, SOUND_TITLE_CLASS } from '@/soundLibrary/rows';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import type {
  OfficialDraft,
  OfficialDraftMoment,
  OfficialDraftOption,
  OfficialSoundRefs,
  OfficialSoundsState,
} from '@/types/soundLibraryAdmin';

/** What the admin changed in a theme's draft; null is No sound. */
export type DraftChoices = Partial<
  Record<ThemeSoundEventId, SoundChoice | null>
>;

const STATE_NAMES: Record<OfficialSoundsState, string> = {
  approved: 'Approved',
  draft: 'Draft',
  weak: 'Weak guess',
};

const optionReason = (
  { fans, from, byLength }: OfficialDraftOption,
  total: number,
) => {
  if (from) return `From ${soundYearText(from)}`;
  if (byLength) return 'Right length';

  return fans ? `${fans} of ${countText(total, 'fan')}` : '';
};

interface TileProps {
  group: string;
  selected: boolean;
  onSelect: () => void;
  title: string;
  detail?: string;
  play?: { previewId: string; url: string };
}

/** One choice for a moment: tap it to choose, its play button to listen. */
const Tile: React.FC<TileProps> = ({
  group,
  selected,
  onSelect,
  title,
  detail,
  play,
}) => (
  <label
    className={`relative flex min-h-[54px] min-w-0 cursor-pointer items-center gap-[9px] rounded-xl border px-[9px] py-[7px] transition-colors ${
      selected
        ? 'border-accent bg-p-800 shadow-[0_0_0_1px_var(--accent)]'
        : 'border-hair bg-white/[0.035] hover:bg-white/[0.07]'
    }`}
  >
    <input
      type="radio"
      name={group}
      checked={selected}
      onChange={onSelect}
      className="peer sr-only"
    />
    <span className="pointer-events-none absolute inset-0 rounded-xl peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" />
    {play && (
      <SoundPlayButton
        small
        previewId={play.previewId}
        source={play.url}
        label={`Play ${title}`}
      />
    )}
    <span className="min-w-0">
      <span className="block break-words text-[12.5px] font-extrabold leading-tight">
        {title}
      </span>
      {detail && (
        <span className="block text-[12px] font-semibold leading-snug tabular-nums text-white/70">
          {detail}
        </span>
      )}
    </span>
  </label>
);

interface MomentRowProps {
  themeId: string;
  draft: OfficialDraftMoment;
  /** undefined: what the draft chose. */
  choice: SoundChoice | null | undefined;
  onChoose: (choice: SoundChoice | null) => void;
  onSearch: () => void;
}

const MomentRow: React.FC<MomentRowProps> = ({
  themeId,
  draft: { moment, total, weak, options, chosen },
  choice,
  onChoose,
  onSearch,
}) => {
  const group = `${themeId}-${moment}`;
  const selected = choice === undefined ? chosen : choice?.hash ?? null;
  // A sound found through "Other sound" joins the draft's own options.
  const extra =
    choice && !options.some((o) => o.candidate.hash === choice.hash)
      ? choice
      : null;
  const note = NEW_MOMENTS.has(moment)
    ? 'New moment'
    : weak
    ? 'Weak guess'
    : null;

  return (
    <div
      role="radiogroup"
      aria-label={momentName(moment)}
      className="grid grid-cols-2 items-stretch gap-2 border-t border-hair py-[9px] md:grid-cols-[150px_minmax(0,1fr)_88px]"
    >
      <div className="col-span-2 flex flex-wrap items-center gap-x-2 self-center md:col-span-1 md:block">
        <h3 className={SOUND_TITLE_CLASS}>{momentName(moment)}</h3>
        {note && <span className={`${SOUND_META_CLASS} md:block`}>{note}</span>}
        <button
          type="button"
          onClick={onSearch}
          aria-label={`Other sound for ${momentName(moment)}`}
          className={`${LINK_CLASS} ml-auto min-h-[40px] md:ml-0 md:min-h-0 md:py-1`}
        >
          Other sound
        </button>
      </div>
      <div className="contents md:grid md:grid-cols-3 md:gap-2">
        {options.map((option) => (
          <Tile
            key={option.candidate.hash}
            group={group}
            selected={selected === option.candidate.hash}
            onSelect={() => onChoose(choiceFromCandidate(option.candidate))}
            title={choiceFromCandidate(option.candidate).name}
            detail={[
              optionReason(option, total),
              lengthText(option.candidate.durationMs),
            ]
              .filter(Boolean)
              .join(', ')}
            play={{
              previewId: `${group}:${option.candidate.hash}`,
              url: option.candidate.url,
            }}
          />
        ))}
        {extra && (
          <Tile
            group={group}
            selected
            onSelect={() => undefined}
            title={extra.name}
            detail={['Your pick', lengthText(extra.durationMs)]
              .filter(Boolean)
              .join(', ')}
            play={{ previewId: `${group}:${extra.hash}`, url: extra.url }}
          />
        )}
      </div>
      <Tile
        group={group}
        selected={selected === null}
        onSelect={() => onChoose(null)}
        title="No sound"
      />
    </div>
  );
};

/** Every moment's sound as it would be approved. */
const soundsToApprove = (draft: OfficialDraft, choices: DraftChoices) => {
  const sounds: OfficialSoundRefs = {};

  draft.moments.forEach(({ moment, chosen, options, delayMs }) => {
    const choice = choices[moment];

    if (choice) {
      sounds[moment] = refOf(choice);
    } else if (choice === undefined && chosen) {
      const option = options.find((o) => o.candidate.hash === chosen);

      sounds[moment] = {
        ...(option
          ? refOf(choiceFromCandidate(option.candidate))
          : { hash: chosen }),
        ...(delayMs && { delayMs }),
      };
    }
  });

  return sounds;
};

interface OfficialDraftPanelProps {
  draft: OfficialDraft;
  choices: DraftChoices;
  onChange: (choices: DraftChoices) => void;
}

const OfficialDraftPanel: React.FC<OfficialDraftPanelProps> = ({
  draft,
  choices,
  onChange,
}) => {
  const [searching, setSearching] = useState<ThemeSoundEventId | null>(null);
  const approve = useApproveOfficialSoundsMutation();
  const [adding, setAdding] = useState<AddingProgress | null>(null);
  const { confirm } = useConfirmation();
  const title = soundYearText(draft.id);
  const isApproved = draft.state === 'approved';
  const sounds = soundsToApprove(draft, choices);
  const count = Object.keys(sounds).length;
  const isChanged = Object.keys(choices).length > 0;

  /** Back to the draft's own choice counts as no change. */
  const choose = (moment: ThemeSoundEventId, choice: SoundChoice | null) => {
    const next = { ...choices, [moment]: choice };
    const chosen = draft.moments.find((m) => m.moment === moment)?.chosen;

    if ((choice?.hash ?? null) === chosen) delete next[moment];
    onChange(next);
  };

  const save = async (next: OfficialSoundRefs, message: string) => {
    try {
      await approve.mutateAsync({
        themeId: draft.id,
        sounds: next,
        onAdding: setAdding,
      });
      onChange({});
      toast.success(message);
    } catch (error) {
      toastError(error, `Couldn’t save the sounds of ${title}`);
    } finally {
      setAdding(null);
    }
  };

  const onTakeAway = () =>
    void confirm({
      key: 'official-sounds-remove',
      type: 'danger',
      title: `Take the sound away from ${title}?`,
      description:
        'The official theme goes silent for everyone. Its sounds stay in the library.',
      confirmText: 'Take away',
      onConfirm: () => save({}, `${title} has no sound now`),
    });

  return (
    <section className="min-w-0">
      <h2 className="text-[20px] font-extrabold tracking-[-0.02em]">{title}</h2>
      <p className={`${SOUND_META_CLASS} mb-2.5`}>
        {isApproved
          ? `Approved${
              draft.approvedAt ? ` ${dateText(draft.approvedAt)}` : ''
            }. Fans hear the selected sounds.`
          : draft.state === 'weak'
          ? 'Too few fans agree on this year, so some sounds come from the nearest years.'
          : 'The sound most fans chose is selected. Listen, and swap what doesn’t fit.'}
      </p>
      {draft.moments.map((moment) => (
        <MomentRow
          key={moment.moment}
          themeId={draft.id}
          draft={moment}
          choice={choices[moment.moment]}
          onChoose={(choice) => choose(moment.moment, choice)}
          onSearch={() => setSearching(moment.moment)}
        />
      ))}
      <div className="sticky bottom-0 z-[5] flex flex-wrap items-center justify-end gap-3.5 border-t border-hair bg-p-950 py-3.5">
        {isApproved && (
          <Button
            variant="surface"
            size="lg"
            className="dp-act--quiet dp-act--danger mr-auto"
            disabled={approve.isPending}
            onClick={onTakeAway}
          >
            Take the sound away
          </Button>
        )}
        <span className={`${SOUND_META_CLASS} hidden md:block`}>
          Fans hear it a few minutes later.
        </span>
        <Button
          variant="cta"
          size="lg"
          className="!px-[22px]"
          disabled={
            approve.isPending || count === 0 || (isApproved && !isChanged)
          }
          onClick={() => void save(sounds, `${title} approved`)}
        >
          {approve.isPending
            ? addingText(adding) ?? 'Saving…'
            : isApproved
            ? `Update ${title}`
            : `Approve ${title}`}
        </Button>
      </div>
      {searching && (
        <SoundSearchModal
          moment={searching}
          onClose={() => setSearching(null)}
          onUse={(choice) => {
            choose(searching, choice);
            setSearching(null);
          }}
        />
      )}
    </section>
  );
};

interface OfficialTabProps {
  /** The theme it opens on. */
  startId: string;
  onBack: () => void;
  /** Kept by the page: they outlive switching themes and tabs. */
  choices: Record<string, DraftChoices>;
  onChange: (themeId: string, choices: DraftChoices) => void;
}

/** The official themes' sounds: a draft from fans' choices, approved by hand. */
const OfficialTab: React.FC<OfficialTabProps> = ({
  startId,
  onBack,
  choices,
  onChange,
}) => {
  const [themeId, setPicked] = useState(startId);
  const list = useOfficialSoundsListQuery();
  const themes = list.data?.themes ?? [];
  const draft = useOfficialSoundsDraftQuery(themeId);

  useStopPreviewOnUnmount();

  if (!list.data) {
    return <TabStatus isLoading={list.isLoading} what="the official themes" />;
  }

  return (
    <div role="tabpanel" aria-label="Official themes">
      <Button
        variant="surface"
        size="md"
        className="mb-4 !h-[44px] md:!h-[38px]"
        Icon={<ChevronLeft className="size-[18px]" />}
        onClick={onBack}
      >
        Back to the suggestions
      </Button>
      <div className="grid items-start gap-5 md:grid-cols-[230px_minmax(0,1fr)] md:gap-[26px]">
        <nav
          aria-label="Official themes"
          className="-mx-3 flex gap-1 overflow-x-auto px-3 py-1 md:sticky md:top-[18px] md:mx-0 md:grid md:max-h-[calc(100dvh-88px)] md:gap-0.5 md:overflow-y-auto md:px-px"
        >
          {themes.map(({ id, state }) => (
            <button
              key={id}
              type="button"
              aria-current={id === themeId ? 'true' : undefined}
              onClick={() => setPicked(id)}
              className={`flex h-[44px] flex-none items-center justify-between gap-2 whitespace-nowrap rounded-[10px] px-3 text-left text-[14px] font-extrabold focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent md:h-[40px] ${
                id === themeId
                  ? 'bg-p-800 shadow-[inset_0_0_0_1px_var(--accent)]'
                  : 'hover:bg-white/5'
              }`}
            >
              {soundYearText(id)}
              <small className="hidden text-[12.5px] font-semibold text-white/70 md:block">
                {STATE_NAMES[state]}
                {Object.keys(choices[id] ?? {}).length > 0 ? ', changed' : ''}
              </small>
            </button>
          ))}
        </nav>
        {draft.data ? (
          <OfficialDraftPanel
            key={draft.data.id}
            draft={draft.data}
            choices={choices[draft.data.id] ?? {}}
            onChange={(next) => onChange(draft.data.id, next)}
          />
        ) : (
          <TabStatus isLoading={draft.isLoading} what="this draft" />
        )}
      </div>
    </div>
  );
};

export default OfficialTab;
