'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import CrossfadeFlag from './CrossfadeFlag';
import { useRoundProgress } from './useRoundProgress';
import { useShownVoter } from './useShownVoter';
import { VoterInfo } from './useVoterInfo';
import VotePopupLayer, { useShownVotePopup } from './VotePopup';
import WaitingFlagsMosaic from './WaitingFlagsMosaic';

import { VoterMark } from '@/components/jurors/JurorMark';
import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { VotingCountry } from '@/models';
import NameCard from '@/sharedFlag/NameCard';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';

/** At most this many marks in the jury's window ("All at once"). */
const JURY_MARKS = 5;

/**
 * "All at once" (docs/jurors.md): the jury as one voter. One jury voter is
 * itself; several are "The jury" with their count ("8 jurors", "8 juries",
 * "8 voters"), their marks over the flat panel.
 */
export const useJuryTogetherLine = (voter: VoterInfo) => {
  const t = useTranslations('simulation.juryTogether');
  const voters = voter.juryVoters;

  if (!voter.together || voters.length === 0) return null;
  if (voters.length === 1) {
    return { single: voters[0], title: voters[0].name, caption: undefined };
  }

  return {
    single: undefined,
    title: t('theJury'),
    caption: t('count', { kind: voter.voterKind, count: voters.length }),
  };
};

/** The jury's marks: jurors' pictures or initials, countries' round flags. */
export const JuryMarks = ({ voters }: { voters: VotingCountry[] }) => (
  <div
    aria-hidden="true"
    style={{ containerType: 'size' }}
    className="absolute inset-0 flex items-center justify-center gap-[3cqw] bg-[var(--p-900)] px-[6cqw]"
  >
    {voters.slice(0, JURY_MARKS).map((voter) => (
      <span
        key={voter.code}
        className="block aspect-square w-[15cqw] max-w-[30cqh] shrink-0 overflow-hidden rounded-full [&>*]:!size-full [&>*]:!text-[5cqw]"
      >
        <VoterMark voter={voter} size={48}>
          <img
            src={getFlagPath(voter, 'round')}
            onError={(e) => handleFlagError(e.currentTarget, voter, 'round')}
            alt=""
            className="size-full rounded-full object-cover"
          />
        </VoterMark>
      </span>
    ))}
    {voters.length > JURY_MARKS && (
      <span className="shrink-0 text-[5cqw] font-extrabold text-white/75">
        +{voters.length - JURY_MARKS}
      </span>
    )}
  </div>
);

interface WindowFrameProps {
  /** Flag shown full-bleed where the broadcast shows the spokesperson. */
  country?: VotingCountry;
  /** Replaces the flag (the televote reveal shows the countries waiting). */
  feature?: React.ReactNode;
  /** Left out when the picture says it (an entry's name card). */
  title?: React.ReactNode;
  /** A sentence ("Semi-Final 1 is over"), not a name: no capitals. */
  sentenceTitle?: boolean;
  caption?: React.ReactNode;
  /** A line of its own under the title and caption (the winner's song). */
  detail?: React.ReactNode;
  /** 0-1; omitted hides the line. */
  progress?: number;
  /** Over the picture and its caption, not the line (the popups). */
  overlay?: React.ReactNode;
  className?: string;
  /** Sizes the picture (default: whatever height the frame leaves it). */
  windowClassName?: string;
}

/**
 * The spokesperson's window: a picture (the voter's flag) over a flat caption
 * bar, like the broadcast's "Malta, 15th of 26 countries". When the voter
 * changes only the flag and the caption change, in place.
 */
export const WindowFrame = ({
  country,
  feature,
  title,
  sentenceTitle = false,
  caption,
  detail,
  progress,
  overlay,
  className = '',
  windowClassName = 'flex-1 min-h-[150px]',
}: WindowFrameProps) => (
  <div className={`relative flex flex-col ${className}`}>
    <div
      className={`dp-sim-window relative overflow-hidden ${windowClassName}`}
    >
      {feature ?? <CrossfadeFlag country={country} />}
    </div>
    <div className="dp-sim-caption flex shrink-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-[11px] pb-3">
      {title && (
        <span
          className={`min-w-0 font-extrabold leading-tight tracking-[-0.01em] text-white [overflow-wrap:anywhere] ${
            sentenceTitle ? 'text-[17px]' : 'text-[19px] uppercase'
          }`}
        >
          {title}
        </span>
      )}
      {caption && (
        <span className="text-[14px] font-semibold leading-tight text-white/75">
          {caption}
        </span>
      )}
      {detail && (
        <span className="mt-0.5 basis-full text-[14px] font-semibold leading-snug text-white/75 [overflow-wrap:anywhere]">
          {detail}
        </span>
      )}
    </div>
    {progress !== undefined && (
      // shrink-0: an empty 3px box would be the first thing a held column
      // squeezes away.
      <div className="dp-sim-progress h-[3px] shrink-0" aria-hidden="true">
        <i style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
    )}
    {overlay && (
      // Not one of the column's heights (`useColumnFit`).
      <div
        data-col-overlay=""
        className="pointer-events-none absolute inset-x-0 top-0"
        style={{ bottom: progress === undefined ? 0 : 3 }}
      >
        {overlay}
      </div>
    )}
  </div>
);

interface VoterWindowProps {
  voter: VoterInfo;
  className?: string;
  windowClassName?: string;
}

export const useOrdinalCaption = (
  voter: Pick<VoterInfo, 'index' | 'total' | 'voterKind' | 'isLeader'> &
    Partial<Pick<VoterInfo, 'phase' | 'isSecondRound'>>,
) => {
  const t = useTranslations('simulation');

  // Every jury has voted: the window shows who's ahead.
  if (voter.isLeader) return t('resultsSoFar.inTheLead');
  // Entries, not voters: only how far it is.
  if (voter.phase === 'parade') {
    return t('flagParade.count', { index: voter.index, total: voter.total });
  }

  const key = voter.isSecondRound
    ? 'ordinalOfTelevotes'
    : voter.voterKind === 'jurors'
    ? 'ordinalOfJurors'
    : voter.voterKind === 'voters'
    ? 'ordinalOfVoters'
    : 'ordinalOfCountries';

  return t.rich(key, {
    index: voter.index,
    length: voter.total,
    span: (chunks) => <>{chunks}</>,
  });
};

/** Whether `country` is one of the stage's entries, not who votes. */
export const showsEntry = (voter: VoterInfo) =>
  voter.phase === 'televote' || !!voter.isLeader;

const VoterWindow = ({
  voter,
  className,
  windowClassName,
}: VoterWindowProps) => {
  const t = useTranslations('simulation');
  const progress = useRoundProgress(voter);
  // The jury that gave the 12 stays up until it's done; the line moves on.
  const shown = useShownVoter(voter);
  const ordinal = useOrdinalCaption(shown);
  const jury = useJuryTogetherLine(voter);
  const popup = useShownVotePopup(voter, shown);
  const sharedFlag = useSharedFlag();

  // Lowest to highest: no voter to show, so the window shows who the value
  // could go to, the countries still waiting; the caption names the value.
  if (voter.phase === 'reveal') {
    return (
      <WindowFrame
        className={className}
        windowClassName={windowClassName}
        feature={<WaitingFlagsMosaic className="absolute inset-0" />}
        title={t('pointsGoTo', { count: voter.points })}
        caption={ordinal}
        progress={progress}
      />
    );
  }

  if (jury) {
    return (
      <WindowFrame
        className={className}
        windowClassName={windowClassName}
        country={jury.single}
        feature={
          jury.single ? undefined : <JuryMarks voters={voter.juryVoters} />
        }
        title={jury.title}
        caption={jury.caption}
        progress={progress}
      />
    );
  }

  // An entry rather than a voter (the televote goes through them, the leader
  // at the stop), where every entry has the same flag.
  if (sharedFlag && shown.country && showsEntry(shown)) {
    return (
      <WindowFrame
        className={className}
        windowClassName={windowClassName}
        feature={
          <CrossfadeFlag
            country={shown.country}
            renderCard={(entry) => (
              <NameCard
                name={entry.name}
                song={sharedFlag.songOf(entry.code)?.song}
              />
            )}
          />
        }
        caption={ordinal}
        progress={progress}
      />
    );
  }

  return (
    <WindowFrame
      className={className}
      windowClassName={windowClassName}
      country={shown.country}
      title={shown.country?.name ?? ''}
      caption={ordinal}
      progress={progress}
      overlay={<VotePopupLayer shown={popup} place="window" />}
    />
  );
};

export default React.memo(VoterWindow);
