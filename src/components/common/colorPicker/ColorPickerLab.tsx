'use client';
import React, { useEffect, useState } from 'react';

import ColorPicker from './ColorPicker';
import FIXTURE from './storedColors.fixture.json';
import { normalizeValue } from './value';

import { BUILTIN_INTERFACE_ACCENTS } from '@/theme/interfaceAccents';
import {
  getInterfaceTokens,
  INTERFACE_TOKEN_VARS,
  interfaceTokensToCssVars,
} from '@/theme/oklch';
import { getThemeForYear, YEARS_WITH_THEME } from '@/theme/themes';

const VALUES = [
  '231 42% 37%',
  'radial-gradient(circle, RGBA(189, 142, 61, 1) 0%, rgba(168,133,66,1) 36%, rgba(0,0,0,1) 94%)',
  'linear-gradient(90deg, rgba(98,57,148,1) 0%, rgba(73, 42, 120, 0.65) 100%)',
  'not a color',
  ...FIXTURE.gradients,
  ...FIXTURE.solids,
];
const SWATCHES = [
  'hsl(0, 0%, 100%)',
  'hsl(0, 0%, 0%)',
  '248 50% 21%',
  '249 43% 49%',
  '260 8% 14%',
  '231 42% 37%',
  '212 72% 72%',
  '215 39% 13%',
  '236 46% 71%',
  '236 15% 36%',
  '244 10% 66%',
  '216 10% 72% 0.5',
  '38 49% 49%',
  VALUES[1],
  '40 82% 54%',
  '61 75% 58%',
  '30 81% 49%',
];

/** `?w=390&year=2023&v=1&text`: the width, the theme, the value, a text field. */
const readParams = () => {
  const params = new URLSearchParams(window.location.search);

  return {
    width: Number(params.get('w')) || 654,
    theme: params.get('year') ?? '',
    index: Number(params.get('v')) || 0,
    isText: params.has('text'),
  };
};

/** Dev-only page for the colour picker (`/dev/color-picker`). */
const ColorPickerLab = () => {
  const [setup, setSetup] = useState<ReturnType<typeof readParams> | null>(
    null,
  );
  const [value, setValue] = useState<string | undefined>();
  const [counts, setCounts] = useState({ changes: 0, ends: 0 });

  useEffect(() => {
    const params = readParams();

    setSetup(params);
    setValue(VALUES[params.index]);
  }, []);

  const year = setup?.theme;

  useEffect(() => {
    const { style } = document.documentElement;
    const tokens = year
      ? interfaceTokensToCssVars(
          getInterfaceTokens(
            getThemeForYear(year).colors.primary,
            BUILTIN_INTERFACE_ACCENTS[year],
          ),
        )
      : {};

    INTERFACE_TOKEN_VARS.forEach((name) =>
      style.setProperty(name, tokens[name as keyof typeof tokens] ?? ''),
    );
  }, [year]);

  if (!setup) return null;

  const { width, index, theme, isText } = setup;
  const original = VALUES[index];
  const open = (next: number) => {
    setSetup({ ...setup, index: next });
    setValue(VALUES[next]);
    setCounts({ changes: 0, ends: 0 });
  };

  return (
    <main
      className="h-screen overflow-y-auto bg-p-950 text-white"
      style={{ padding: width < 640 ? 16 : 22 }}
    >
      <div style={{ maxWidth: width }}>
        <ColorPicker
          key={index}
          value={value}
          onChange={(next) => {
            setValue(next);
            setCounts((c) => ({ ...c, changes: c.changes + 1 }));
          }}
          onChangeEnd={() => setCounts((c) => ({ ...c, ends: c.ends + 1 }))}
          defaultValue="hsl(0, 0%, 100%)"
          allowGradient={!isText}
          allowAlpha={!isText}
          swatches={SWATCHES}
          swatchesLabel="Colors in this theme"
          compact={width < 640}
        >
          {normalizeValue(value) !== normalizeValue(original) && (
            <button
              type="button"
              className="self-start text-[13px] font-bold"
              onClick={() => setValue(original)}
            >
              Back to 2026’s
            </button>
          )}
        </ColorPicker>
      </div>
      <div className="mt-8 flex max-w-[900px] flex-wrap items-center gap-3 text-[13px]">
        <button type="button" onClick={() => open(Math.max(0, index - 1))}>
          Previous
        </button>
        <span>
          {index + 1} of {VALUES.length}
        </span>
        <button
          type="button"
          onClick={() => open(Math.min(VALUES.length - 1, index + 1))}
        >
          Next
        </button>
        <label>
          Theme{' '}
          <select
            className="bg-p-800"
            value={theme}
            onChange={(e) => setSetup({ ...setup, theme: e.target.value })}
          >
            <option value="">The active one</option>
            {YEARS_WITH_THEME.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </label>
        <label>
          Width{' '}
          <input
            type="range"
            min={288}
            max={900}
            value={width}
            onChange={(e) =>
              setSetup({ ...setup, width: Number(e.target.value) })
            }
          />{' '}
          {width}
        </label>
        <span data-counts>
          {counts.changes} changes, {counts.ends} finished
        </span>
        <code data-value className="w-full break-all">
          {value}
        </code>
      </div>
    </main>
  );
};

export default ColorPickerLab;
