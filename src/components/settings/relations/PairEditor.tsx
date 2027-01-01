import { useLocale } from 'next-intl';
import React, { useEffect, useId, useRef, useState } from 'react';

import AffinitySlider from './AffinitySlider';
import { Direction, formatAffinity } from './model';
import { useRelations } from './RelationsContext';
import { useAffinityWords } from './useAffinityWords';
import { readPair, relationEffect } from './voteSample';

import Button from '@/components/common/Button';
import { Checkbox } from '@/components/common/Checkbox';

/** A pause this long while dragging saves the value. */
const COMMIT_DELAY = 250;

interface PairEditorProps {
  a: string;
  b: string;
  valueOf: (direction: Direction) => number;
  /** What it goes back to. */
  defaultOf: (direction: Direction) => number;
  onSet: (direction: Direction, value: number) => void;
}

/** What a relation does to the points, by this contest's odds. */
const EffectLine: React.FC<Direction & { value: number }> = ({
  from,
  to,
  value,
}) => {
  const { diaspora, contest, countryOf, isInContest, sample } = useRelations();
  const { t } = useAffinityWords();
  const locale = useLocale();
  const missing = [from, to].find((code) => !isInContest(code));
  const className =
    'mt-2 text-[13px] font-semibold leading-[1.45] text-white/80 text-pretty';

  if (sample.entries.length < 2) return null;
  if (missing) {
    return (
      <p className={className}>
        {t('notInContest', { country: countryOf(missing).name, contest })}
      </p>
    );
  }

  const effect = relationEffect(sample, from, to, {
    ...diaspora,
    enabled: true,
  });
  const show = (points: number) => points.toLocaleString(locale);

  if (value === 0) {
    return (
      <p className={className}>
        {t('effect.oddsAlone', {
          televote: show(Math.round(effect.televote)),
          jury: show(Math.round(effect.jury)),
        })}
      </p>
    );
  }

  const [televote, televoteWithout] = readPair(
    effect.televote,
    effect.televoteWithout,
  );
  const [jury, juryWithout] = readPair(effect.jury, effect.juryWithout);

  return (
    <p className={className}>
      {televote === televoteWithout && jury === juryWithout
        ? t('effect.same', { televote: show(televote), jury: show(jury) })
        : t('effect.changes', {
            televote: show(televote),
            televoteWithout: show(televoteWithout),
            jury: show(jury),
            juryWithout: show(juryWithout),
          })}
    </p>
  );
};

/**
 * Two countries' votes for each other, changed in place: a slider per
 * direction (or both at once), what it does to the points, and the way back.
 * Saves after a pause, on letting go and on closing.
 */
const PairEditor: React.FC<PairEditorProps> = ({
  a,
  b,
  valueOf,
  defaultOf,
  onSet,
}) => {
  const { countryOf } = useRelations();
  const { t } = useAffinityWords();
  const id = useId();
  const directions: Direction[] = [
    { from: a, to: b },
    { from: b, to: a },
  ];
  const stored = directions.map(valueOf);
  const defaults = directions.map(defaultOf);
  const [live, setLive] = useState(stored);
  const [linked, setLinked] = useState(stored[0] === stored[1]);
  const pendingRef = useRef<number[] | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const storedKey = stored.join();

  const commit = () => {
    window.clearTimeout(timerRef.current);
    const values = pendingRef.current;

    pendingRef.current = null;
    values?.forEach((value, i) => {
      if (value !== valueOf(directions[i])) onSet(directions[i], value);
    });
  };
  const commitRef = useRef(commit);

  commitRef.current = commit;
  useEffect(() => () => commitRef.current(), []);

  // Undo, Back to the defaults or another window changed them.
  useEffect(() => {
    if (!pendingRef.current) setLive(storedKey.split(',').map(Number));
  }, [storedKey]);

  const change = (index: number, value: number) => {
    const next = live.map((v, i) => (linked || i === index ? value : v));

    setLive(next);
    pendingRef.current = next;
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(
      () => commitRef.current(),
      COMMIT_DELAY,
    );
  };

  const setBoth = (values: number[]) => {
    setLive(values);
    pendingRef.current = values;
    commitRef.current();
  };

  return (
    <div className="dp-rel-editor">
      {directions.map((direction, i) => (
        <AffinitySlider
          key={direction.from}
          id={`${id}-${i}`}
          label={t('gives', {
            from: countryOf(direction.from).name,
            to: countryOf(direction.to).name,
          })}
          value={live[i]}
          onChange={(value) => change(i, value)}
          onRelease={() => commitRef.current()}
        >
          <EffectLine {...direction} value={stored[i]} />
        </AffinitySlider>
      ))}
      <div className="dp-rel-editor-foot">
        <Checkbox
          id={`${id}-linked`}
          label={t('bothWays')}
          checked={linked}
          onChange={(e) => {
            setLinked(e.target.checked);
            if (e.target.checked && live[0] !== live[1]) {
              setBoth([live[0], live[0]]);
            }
          }}
        />
        {stored.join() !== defaults.join() && (
          <Button
            variant="quiet"
            size="sm"
            onClick={() => {
              setLinked(defaults[0] === defaults[1]);
              setBoth(defaults);
            }}
          >
            {defaults[0] === defaults[1]
              ? t('backTo', { value: formatAffinity(defaults[0]) })
              : t('backToBoth', {
                  first: formatAffinity(defaults[0]),
                  second: formatAffinity(defaults[1]),
                })}
          </Button>
        )}
      </div>
    </div>
  );
};

export default PairEditor;
