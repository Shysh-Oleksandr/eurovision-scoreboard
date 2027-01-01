import { Heart } from 'lucide-react';
import React, { useDeferredValue, useMemo, useState } from 'react';

import { affinityOf } from './model';
import { useRelations } from './RelationsContext';
import { useAffinityWords } from './useAffinityWords';
import { exampleVote, SampleChannel } from './voteSample';

import Segmented from '@/components/common/Segmented';
import { BoardCap, BoardFlag } from '@/components/setup/hub/lineup/CountryTile';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/**
 * One possible vote of the country, drawn by the real engine with the fan's
 * odds and relations, on the theme's own rows. The draw keeps its seed, so a
 * change to a relation shows what it moved; the text says it's one of many.
 */
const ExampleVote: React.FC<{ code: string }> = ({ code }) => {
  const { diaspora, now, countryOf, entries, isInContest, sample } =
    useRelations();
  const { t } = useAffinityWords();
  const look = useBoardRowLook(entries);
  const [channel, setChannel] = useState<SampleChannel>('televote');
  const [seed, setSeed] = useState(newSeed);
  const settings = useDeferredValue(diaspora);
  const isHere = isInContest(code) && entries.length > 1;
  const vote = useMemo(
    () => (isHere ? exampleVote(sample, code, settings, seed) : null),
    [isHere, sample, code, settings, seed],
  );

  if (!vote) return null;

  const byCode = new Map(entries.map((c) => [c.code, c]));
  const rows = vote[channel];
  const title = t('example.title', { country: countryOf(code).name });

  return (
    <section aria-label={title} className="dp-rel-example">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h3 className="min-w-0 text-[14.5px] font-bold tracking-[-.01em]">
          {title}
        </h3>
        <Segmented<SampleChannel>
          size="sm"
          ariaLabel={title}
          value={channel}
          onChange={setChannel}
          options={[
            { value: 'televote', label: t('example.televote') },
            { value: 'jury', label: t('example.jury') },
          ]}
        />
      </div>
      <ol
        className="dp-rel-ballot"
        style={{ '--half': Math.ceil(rows.length / 2) } as React.CSSProperties}
      >
        {rows.map(({ countryCode, points, pointsId }) => {
          const entry = byCode.get(countryCode) ?? countryOf(countryCode);
          const isFriend =
            settings.enabled && affinityOf(now, code, countryCode) > 0;

          return (
            <li key={pointsId}>
              <div
                className={`dp-scoreboard-font bg-countryItem-juryBg text-countryItem-juryCountryText ${
                  look.rounded ? 'rounded-full' : 'rounded-[3px]'
                } flex h-[28px] min-w-0 flex-1 items-center gap-[6px] overflow-hidden`}
                style={look.rowStyle}
              >
                <BoardFlag country={entry} look={look} />
                <span
                  className={`min-w-0 flex-1 truncate text-[12px] font-bold ${
                    look.uppercase ? 'uppercase' : ''
                  } ${look.flagShape === 'none' ? 'pl-3' : ''}`}
                >
                  {entry.name}
                </span>
                <BoardCap look={look} widthClassName="w-[40px]">
                  <span className="text-[13px] font-bold tabular-nums">
                    {points}
                  </span>
                </BoardCap>
                <span className="sr-only">{points}</span>
              </div>
              <span className="w-[14px] flex-none">
                {isFriend && (
                  <Heart
                    role="img"
                    aria-label={t('example.friend')}
                    className="size-[14px] fill-current text-accent"
                  />
                )}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="dp-rel-note">
        {t('example.note')}{' '}
        <button
          type="button"
          onClick={() => setSeed(newSeed())}
          className="dp-odds-undo rounded font-bold"
        >
          {t('example.again')}
        </button>
      </p>
    </section>
  );
};

export default ExampleVote;
