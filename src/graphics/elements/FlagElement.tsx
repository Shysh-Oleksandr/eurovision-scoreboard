'use client';
import React, { useState, useSyncExternalStore } from 'react';

import { FlagElement as FlagElementModel } from '../model/design';
import { useFirstPlace } from '../render/useFirstPlace';

import {
  HEART_2026_ASPECT,
  HEART_2026_OUTLINE_PATH,
  HEART_2026_VIEWBOX,
  HEART_ASPECT,
  HEART_OUTLINE_PATH,
  HEART_VIEWBOX,
  heart2026MaskStyle,
  heartBox,
  heartMaskStyle,
} from './eurovisionHeart';
import { maskStyle } from './ImageElement';

import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import {
  getFlagPathForImageGeneration,
  handleFlagError,
} from '@/helpers/getFlagPath';
import { BaseCountry } from '@/models';
import { getHostingLogoByCountryCode } from '@/theme/hosting';

const BUILT_IN_CODES = new Set(ALL_COUNTRIES.map((c) => c.code));

/** The flag source: a custom entry's own image, else the code's flag. */
const flagCountry = (el: FlagElementModel): BaseCountry | string =>
  el.flag && !BUILT_IN_CODES.has(el.countryCode)
    ? ({ code: el.countryCode, name: '', flag: el.flag } as BaseCountry)
    : el.countryCode;

/** Counts up when flags that couldn't be loaded should be asked for again. */
let tries = 0;
const waiting = new Set<() => void>();
const onRetry = (listener: () => void) => {
  waiting.add(listener);

  return () => void waiting.delete(listener);
};
const useTries = () =>
  useSyncExternalStore(
    onRetry,
    () => tries,
    () => tries,
  );

/** Flags that fell back to something else (offline) load again. */
export const retryFlags = (): void => {
  tries += 1;
  waiting.forEach((listener) => listener());
};

/**
 * A flag is drawn with something else than its own picture: the globe, or the
 * flag cut to a heart where there's an official one. `handleFlagError` marks
 * the first, `HeartFlag` the second.
 */
export const FELL_BACK = '[data-fallback-stage], [data-heart-fell-back]';

const FlagImg: React.FC<{
  country: BaseCountry | string;
  style: React.CSSProperties;
}> = ({ country, style }) => {
  const src = getFlagPathForImageGeneration(country, 'big-rectangle');

  return (
    <img
      // `handleFlagError` changes the image itself: another flag starts anew.
      key={`${src} ${useTries()}`}
      src={src}
      onError={(e) =>
        handleFlagError(e.currentTarget, country, 'big-rectangle')
      }
      alt={typeof country === 'string' ? country : country.code}
      draggable={false}
      className="block w-full h-full object-cover"
      style={style}
    />
  );
};

const CLASSIC_HEART = {
  aspect: HEART_ASPECT,
  viewBox: HEART_VIEWBOX,
  outlinePath: HEART_OUTLINE_PATH,
  outlineColor: '#000',
  maskStyle: heartMaskStyle,
};

const WHITE_2026_HEART = {
  aspect: HEART_2026_ASPECT,
  viewBox: HEART_2026_VIEWBOX,
  outlinePath: HEART_2026_OUTLINE_PATH,
  outlineColor: '#fff',
  maskStyle: heart2026MaskStyle,
};

/**
 * Hearts: the official heart image when the country has one (as in the rest
 * of the app), else the flag cut to the same heart with its outline. Classic
 * hearts have a black outline, `use2026WhiteHeart` ones the 2026 shape with
 * a white outline.
 */
const HeartFlag: React.FC<{ el: FlagElementModel }> = ({ el }) => {
  const country = flagCountry(el);
  const heart = el.use2026WhiteHeart ? WHITE_2026_HEART : CLASSIC_HEART;
  const official =
    typeof country === 'string'
      ? getHostingLogoByCountryCode(country, el.use2026WhiteHeart)
      : null;
  const [failed, setFailed] = useState<string | null>(null);
  const attempt = `${official} ${useTries()}`;

  if (official && failed !== attempt) {
    return (
      <img
        src={official}
        onError={() => setFailed(attempt)}
        alt={el.countryCode}
        draggable={false}
        className="block w-full h-full object-contain"
      />
    );
  }

  return (
    <div
      className="w-full h-full flex items-center justify-center"
      data-heart-fell-back={official ? '' : undefined}
    >
      <div
        className="relative flex-none"
        style={heartBox(el.w, el.h, heart.aspect)}
      >
        <FlagImg country={country} style={heart.maskStyle} />
        <svg
          viewBox={heart.viewBox}
          className="absolute inset-0 w-full h-full"
          aria-hidden
        >
          <path d={heart.outlinePath} fill={heart.outlineColor} />
        </svg>
      </div>
    </div>
  );
};

/** The picture a flag element is drawn with. */
export const flagPicture = (el: FlagElementModel): string => {
  const country = flagCountry(el);

  return (
    (el.shape === 'heart' && typeof country === 'string'
      ? getHostingLogoByCountryCode(country, el.use2026WhiteHeart)
      : null) ?? getFlagPathForImageGeneration(country, 'big-rectangle')
  );
};

const SavedFlag: React.FC<{ el: FlagElementModel }> = ({ el }) =>
  el.shape === 'heart' ? (
    <HeartFlag el={el} />
  ) : (
    <FlagImg
      country={flagCountry(el)}
      style={el.shape === 'round' ? maskStyle('circle') : maskStyle('none', 4)}
    />
  );

/** The first place of the design's data, in a saved flag's place. */
const FirstFlag: React.FC<{ el: FlagElementModel }> = ({ el }) => {
  const first = useFirstPlace();

  return (
    <SavedFlag
      el={first ? { ...el, countryCode: first.code, flag: first.flag } : el}
    />
  );
};

const FlagElement: React.FC<{ el: FlagElementModel }> = ({ el }) =>
  el.follow ? <FirstFlag el={el} /> : <SavedFlag el={el} />;

export default FlagElement;
