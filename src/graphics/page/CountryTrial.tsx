'use client';
import { useTranslations } from 'next-intl';
import React, { useCallback, useMemo, useRef, useState } from 'react';

import { CountryParts, Design, walkElements } from '../model/design';
import { DesignDataProvider } from '../render/DesignDataContext';
import { TextFitContext, TextFitResult } from '../render/textFit';
import {
  applyCountryFill,
  fillCountry,
  FillEntry,
  fillSlots,
} from '../templates/countryParts';

import CountryButton from './CountryButton';
import CountryList from './CountryList';
import DesignPicture from './DesignPicture';
import { findFillEntry } from './fillEntries';
import type { FillData } from './useFillGroups';

import Button from '@/components/common/Button';
import { FieldHint } from '@/components/common/Field';

/** A long name in two words; the other one for designs that are about it. */
const TRIAL = 'BA';
const SECOND_TRIAL = 'GB';

interface Props {
  design: Design;
  /** What the Country field will fill; null: nothing to try. */
  parts: CountryParts | null;
  fill: FillData;
}

/**
 * The design with another country, before anyone else tries it: only the flag
 * and the name change, because that country may not be in the maker's contest.
 * The line under it says how it went. It never keeps anyone from publishing.
 */
const CountryTrial: React.FC<Props> = ({ design, parts, fill }) => {
  const t = useTranslations('graphics.publish');
  const tp = useTranslations('graphics.page');
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<FillEntry | null>(null);
  const [mine, setMine] = useState(false);
  const [fits, setFits] = useState<Map<string, TextFitResult>>(new Map());

  const home = parts?.kind === 'one' ? parts.home.code : null;
  const entry =
    picked ?? findFillEntry(fill.groups, home === TRIAL ? SECOND_TRIAL : TRIAL);
  const shown = useMemo(() => {
    if (!parts || !entry || mine) return design;

    return applyCountryFill(
      design,
      parts.kind === 'one'
        ? fillCountry(
            design,
            {
              kind: 'one',
              home: parts.home,
              flags: parts.flags,
              picture: parts.picture,
              names: parts.names,
              nameIn: parts.nameIn,
            },
            entry,
            fill.own,
          )
        : // Every place gets it: each of the names has to fit.
          fillSlots(
            design,
            parts,
            parts.slots.map(() => entry),
          ),
    );
  }, [design, parts, entry, mine, fill.own]);

  const saved = useMemo(() => {
    const texts = new Map<string, string>();

    walkElements(design.elements, (el) => {
      if (el.type === 'text') texts.set(el.id, el.text);
    });

    return texts;
  }, [design]);
  const onFit = useCallback(
    (id: string, result: TextFitResult) =>
      setFits((prev) => new Map(prev).set(id, result)),
    [],
  );
  const scope = useMemo(() => ({ saved, onFit }), [saved, onFit]);

  /** How the changed texts came out. */
  const outcome = useMemo(() => {
    let smaller = false;
    let fails = false;

    walkElements(shown.elements, (el) => {
      if (el.type !== 'text' || el.text === saved.get(el.id)) return;
      const result = fits.get(el.id);

      if (!result) return;
      if (!result.fits) fails = true;
      else if (result.size < el.fontSize) smaller = true;
    });

    return fails ? 'fails' : smaller ? 'smaller' : 'fits';
  }, [shown, saved, fits]);

  const picture = (
    <DesignDataProvider binding={design.data}>
      <TextFitContext.Provider value={scope}>
        <DesignPicture
          design={shown}
          nodeRef={nodeRef}
          frame="stage"
          onMeasured={() => {}}
        />
      </TextFitContext.Provider>
    </DesignDataProvider>
  );

  if (!parts || !entry) {
    return (
      <section className="gfx-trial">
        <h3>{t('yourDesign')}</h3>
        {picture}
      </section>
    );
  }
  if (picking) {
    return (
      <CountryList
        groups={fill.groups}
        contestName={fill.contestName}
        current={entry.code}
        onBack={() => setPicking(false)}
        onPick={(next) => {
          setPicked(next);
          setMine(false);
          setPicking(false);
        }}
      />
    );
  }

  return (
    <section className="gfx-trial">
      <h3>{t('trial.title')}</h3>
      <FieldHint>
        {mine
          ? t('trial.mine')
          : parts.kind === 'one' &&
            (parts.number || parts.pair || parts.points || parts.song)
          ? t('trial.hintSong')
          : t('trial.hint')}
      </FieldHint>
      {picture}
      {!mine && (
        <p
          className={
            outcome === 'fails' ? 'gfx-trial-say is-bad' : 'gfx-trial-say'
          }
          role="status"
        >
          {t(`trial.${outcome}`)}
        </p>
      )}
      <CountryButton
        entry={entry}
        label={tp('country')}
        onPress={() => setPicking(true)}
      />
      <Button
        variant="quiet"
        size="sm"
        className="gfx-pub-more"
        onClick={() => setMine((v) => !v)}
      >
        {mine ? t('trial.again', { name: entry.name }) : t('trial.showMine')}
      </Button>
    </section>
  );
};

export default CountryTrial;
