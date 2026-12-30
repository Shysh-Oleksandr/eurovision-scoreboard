import { ChevronDown, ChevronUp, TriangleAlert } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { toastError, TabStatus, useUndoToast } from './controls';
import {
  addingText,
  countText,
  dateText,
  lengthText,
  momentName,
} from './names';
import { stopSet } from './setPlayer';
import SetStrip, { PlaySetButton } from './SetStrip';

import type { AddingProgress } from '@/api/soundLibrary';
import {
  useDecideSoundsMutation,
  useOfficialRowDetailsQuery,
  useOfficialRowsQuery,
} from '@/api/soundSuggestions';
import Button from '@/components/common/Button';
import { soundYearText } from '@/soundLibrary/labels';
import {
  stopSoundPreview,
  useStopPreviewOnUnmount,
} from '@/soundLibrary/previewPlayer';
import {
  SOUND_LIST_CLASS,
  SOUND_META_CLASS,
  SOUND_TITLE_CLASS,
} from '@/soundLibrary/rows';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import { THEME_SOUND_EVENTS } from '@/theme/themeSoundEvents';
import type {
  OfficialSoundsRow,
  SetSound,
  SoundCredit,
  SuggestedSet,
} from '@/types/soundSuggestions';

const stopEverything = () => {
  stopSoundPreview();
  stopSet();
};

const HEADING_CLASS = 'mb-2 text-[13px] font-bold text-white/70';

const creditText = (credit: SoundCredit | undefined) => {
  const names = (credit?.fans ?? []).map(({ username }) => `@${username}`);

  if (names.length === 0) return 'fans';

  return credit?.others ? `${names[0]} and others` : names.join(' and ');
};

/** "@name changes Televote points", or whose theme it is. */
const setTitle = ({ by, changes, themeName }: SuggestedSet) => {
  const name = by ? `@${by.username}` : 'A fan';

  return changes
    ? `${name} changes ${changes.map(momentName).join(', ')}`
    : [name, themeName].filter(Boolean).join(', ');
};

const usageText = ({ people, contests }: SuggestedSet) =>
  contests > 0
    ? `played in ${countText(contests, 'contest')} by ${
        people === 1 ? '1 person' : `${people} people`
      }`
    : 'not played by others yet';

const setMeta = (set: SuggestedSet) =>
  [
    set.kind === 'found'
      ? 'Found in public themes'
      : set.createdAt && `Suggested ${dateText(set.createdAt)}`,
    !set.changes && usageText(set),
  ]
    .filter(Boolean)
    .join(', ');

const SoundCell: React.FC<{ id: string; sound?: SetSound }> = ({
  id,
  sound,
}) => (
  <div className="flex min-h-[40px] items-center gap-2.5 md:min-h-[36px]">
    {sound ? (
      <>
        <SoundPlayButton
          small
          previewId={id}
          source={sound.url}
          label={`Play ${momentName(sound.moment)}`}
        />
        <span className="tabular-nums">{lengthText(sound.durationMs)}</span>
      </>
    ) : (
      <span className="font-semibold text-white/70">No sound</span>
    )}
  </div>
);

/** Moment by moment: the set beside what plays now. */
const Comparison: React.FC<{
  themeId: string;
  set: SuggestedSet;
  now: SetSound[] | undefined;
}> = ({ themeId, set, now }) => {
  const suggested = new Map(set.sounds.map((sound) => [sound.moment, sound]));
  const current = new Map((now ?? []).map((sound) => [sound.moment, sound]));
  const quiet = 'flex min-h-[36px] items-center font-semibold text-white/70';

  return (
    <table className="w-full border-collapse text-left text-[13px] font-bold">
      <thead>
        <tr className="text-[12.5px] text-white/70">
          <th className="w-[40%] pb-1.5 pr-2.5 md:w-[156px]">Moment</th>
          <th className="pb-1.5 pr-2.5">Suggested</th>
          {now && <th className="pb-1.5">Now</th>}
        </tr>
      </thead>
      <tbody>
        {THEME_SOUND_EVENTS.filter((moment) =>
          // A swap: only what it changes.
          set.changes
            ? set.changes.includes(moment)
            : suggested.has(moment) || current.has(moment),
        ).map((moment) => {
          const sound = suggested.get(moment);
          const live = current.get(moment);
          const isSame = !sound?.kept && !!live && sound?.hash === live.hash;

          return (
            <tr key={moment} className="border-t border-hair">
              <td className="py-1 pr-2.5">{momentName(moment)}</td>
              <td className="py-1 pr-2.5">
                {sound?.kept ? (
                  <span className={quiet}>Keeps the one now</span>
                ) : (
                  <SoundCell id={`new:${themeId}:${moment}`} sound={sound} />
                )}
              </td>
              {now && (
                <td className="py-1">
                  {isSame ? (
                    <span className={quiet}>The same</span>
                  ) : (
                    <SoundCell id={`now:${themeId}:${moment}`} sound={live} />
                  )}
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

interface RowProps {
  row: OfficialSoundsRow;
  isOpen: boolean;
  onToggle: () => void;
  onByHand: () => void;
}

/** One official theme with something new: listen, then Approve. */
const WaitingRow: React.FC<RowProps> = ({
  row,
  isOpen,
  onToggle,
  onByHand,
}) => {
  const { id, now } = row;
  const details = useOfficialRowDetailsQuery(id, isOpen);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [adding, setAdding] = useState<AddingProgress | null>(null);
  const decide = useDecideSoundsMutation();
  const undoToast = useUndoToast();
  const all = [row.best!, ...(details.data?.others ?? [])];
  const set = all.find(({ key }) => key === pickedKey) ?? row.best!;
  const theme = soundYearText(id);
  const kept = set.sounds.filter((sound) => sound.kept).length;

  const undo = () => decide.mutateAsync({ themeId: id, decision: 'undo' });

  const run = async (decision: 'approve' | 'refuse', message: string) => {
    stopEverything();
    try {
      await decide.mutateAsync({
        themeId: id,
        decision,
        set,
        onAdding: setAdding,
      });
      undoToast(message, undo);
    } catch (error) {
      toastError(error, `Couldn’t save the sounds of ${theme}`);
    } finally {
      setAdding(null);
    }
  };

  return (
    <div className="border-t border-hair first:border-t-0">
      <div className="grid items-center gap-x-5 gap-y-2.5 px-3 py-3.5 md:grid-cols-[128px_minmax(0,1fr)_minmax(200px,300px)_auto] md:px-4">
        <div>
          <h3 className="text-[17px] font-extrabold tracking-[-0.015em]">
            {theme}
          </h3>
          <p className={`${SOUND_META_CLASS} [overflow-wrap:anywhere]`}>
            {now ? `Now by ${creditText(now.credit)}` : 'Silent now'}
          </p>
        </div>
        <div className="min-w-0">
          <div className={`${SOUND_TITLE_CLASS} [overflow-wrap:anywhere]`}>
            {setTitle(set)}
          </div>
          <div className={SOUND_META_CLASS}>{setMeta(set)}</div>
          {kept > 0 && !set.changes && (
            <div className={SOUND_META_CLASS}>
              Keeps {kept} of the sounds it has now
            </div>
          )}
          {set.sounds.map(
            ({ moment, loudestMs }) =>
              loudestMs !== undefined && (
                <p
                  key={moment}
                  className="mt-1.5 flex gap-2 text-[12.5px] font-semibold leading-snug"
                >
                  <TriangleAlert
                    className="size-4 flex-none text-accent"
                    aria-hidden="true"
                  />
                  {momentName(moment)} is loudest after{' '}
                  {Math.round(loudestMs / 1000)} s, too late for a presentation
                </p>
              ),
          )}
        </div>
        <SetStrip
          id={`set:${set.key}`}
          sounds={set.sounds}
          marked={set.changes}
        />
        <div className="flex items-center gap-2">
          <PlaySetButton
            id={`set:${set.key}`}
            sounds={set.sounds}
            label={`Play the sounds for ${theme} in show order`}
          />
          <Button
            variant={isOpen ? 'cta' : 'surface'}
            size="md"
            className="!h-[44px] flex-1 md:!h-[38px] md:flex-none"
            disabled={decide.isPending}
            onClick={() =>
              void run(
                'approve',
                `${theme} has sounds by ${creditText(set.credit)} now`,
              )
            }
          >
            {decide.isPending ? addingText(adding) ?? 'Saving…' : 'Approve'}
          </Button>
          <Button
            variant="surface"
            size="md"
            className="dp-act--quiet !size-[44px] flex-none justify-center !px-0 md:!size-[38px]"
            aria-expanded={isOpen}
            aria-label={`Details for ${theme}`}
            Icon={
              isOpen ? (
                <ChevronUp className="size-[18px]" />
              ) : (
                <ChevronDown className="size-[18px]" />
              )
            }
            onClick={onToggle}
          />
        </div>
      </div>
      {isOpen && (
        <div className="grid gap-[18px] px-3 pb-[18px] md:pl-[164px] md:pr-4">
          <Comparison themeId={id} set={set} now={now?.sounds} />
          {all.length > 1 && (
            <div>
              <h4 className={HEADING_CLASS}>Other sets for {theme}</h4>
              {all
                .filter(({ key }) => key !== set.key)
                .map((other) => (
                  <div
                    key={other.key}
                    className="flex min-h-[54px] items-center gap-3 border-t border-hair py-2"
                  >
                    <PlaySetButton
                      id={`set:${other.key}`}
                      sounds={other.sounds}
                      label={`Play ${setTitle(other)} in show order`}
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className={`${SOUND_TITLE_CLASS} [overflow-wrap:anywhere]`}
                      >
                        {setTitle(other)}
                      </div>
                      <div className={SOUND_META_CLASS}>{setMeta(other)}</div>
                    </div>
                    <Button
                      variant="surface"
                      size="md"
                      className="!h-[44px] flex-none md:!h-[38px]"
                      onClick={() => {
                        stopEverything();
                        setPickedKey(other.key);
                      }}
                    >
                      Look at it
                    </Button>
                  </div>
                ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="surface"
              size="md"
              disabled={decide.isPending}
              onClick={() => void run('refuse', `Not chosen for ${theme}`)}
            >
              Not this one
            </Button>
            <Button
              variant="surface"
              size="md"
              className="dp-act--quiet"
              onClick={onByHand}
            >
              Choose sounds by hand
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

/** Nothing new: who made them, and a way to change them. */
const QuietRow: React.FC<{ row: OfficialSoundsRow; onByHand: () => void }> = ({
  row: { id, now },
  onByHand,
}) => {
  const theme = soundYearText(id);

  return (
    <div className="flex min-h-[54px] items-center gap-3 border-t border-hair px-3 py-2 first:border-t-0 md:px-4">
      <h3 className={`${SOUND_TITLE_CLASS} w-[80px] flex-none md:w-[132px]`}>
        {theme}
      </h3>
      <p
        className={`${SOUND_META_CLASS} min-w-0 flex-1 [overflow-wrap:anywhere]`}
      >
        {now
          ? `Sounds by ${creditText(now.credit)}`
          : 'Silent, nothing to offer yet'}
      </p>
      <Button
        variant="surface"
        size="md"
        className="dp-act--quiet !h-[44px] flex-none md:!h-[38px]"
        aria-label={`Choose sounds for ${theme} by hand`}
        onClick={onByHand}
      >
        By hand
      </Button>
      {now && (
        <PlaySetButton
          id={`live:${id}`}
          sounds={now.sounds}
          label={`Play the sounds of ${theme} in show order`}
        />
      )}
    </div>
  );
};

/**
 * The official themes' sounds (docs/sound-library.md §8): what fans suggest,
 * the best set first, and everything that needs nothing.
 */
const SuggestionsTab: React.FC<{ onByHand: (themeId: string) => void }> = ({
  onByHand,
}) => {
  const query = useOfficialRowsQuery();
  const [openId, setOpenId] = useState<string | null>(null);

  useStopPreviewOnUnmount();
  useEffect(() => stopSet, []);

  if (!query.data) {
    return <TabStatus isLoading={query.isLoading} what="the official themes" />;
  }

  const { rows } = query.data;
  const waiting = rows.filter(({ best }) => best);
  const quiet = rows.filter(({ best }) => !best);

  return (
    <>
      <h2 className={HEADING_CLASS}>To look at</h2>
      <div className={SOUND_LIST_CLASS}>
        {waiting.map((row) => (
          <WaitingRow
            // Another set in front starts afresh.
            key={`${row.id}:${row.best!.key}`}
            row={row}
            isOpen={openId === row.id}
            onToggle={() => {
              stopEverything();
              setOpenId((id) => (id === row.id ? null : row.id));
            }}
            onByHand={() => onByHand(row.id)}
          />
        ))}
        {waiting.length === 0 && (
          <p className={`${SOUND_META_CLASS} px-4 py-4`}>
            Nothing to look at. New suggestions show here.
          </p>
        )}
      </div>
      {quiet.length > 0 && (
        <>
          <h2 className={`${HEADING_CLASS} mt-[26px]`}>Up to date</h2>
          <div className={SOUND_LIST_CLASS}>
            {quiet.map((row) => (
              <QuietRow
                key={row.id}
                row={row}
                onByHand={() => onByHand(row.id)}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
};

export default SuggestionsTab;
