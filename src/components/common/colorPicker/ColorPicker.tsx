'use client';
import './colorPicker.css';

import { Pipette } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  ReactNode,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  BLACK,
  Color,
  fromHsv,
  Hsv,
  readTypedColor,
  toHex,
  toHsv,
  writeColor,
} from './color';
import { ChannelSlider, ColorArea, DraftInput } from './controls';
import {
  addStop,
  Gradient,
  gradientAngle,
  GradientKind,
  gradientFrom,
  MIN_STOPS,
  nextFreePlace,
  readGradient,
  removeStop,
  setAngle,
  setKind,
  setStopColor,
  StopEdit,
  writeGradient,
} from './gradient';
import GradientBar from './GradientBar';
import GradientTools from './GradientTools';
import Swatches from './Swatches';
import { useEditedValue } from './useEditedValue';
import { useStable } from './useStable';
import {
  isSameLook,
  lookOf,
  normalizeValue,
  readValue,
  toStoredValue,
  valueToHex,
} from './value';

import { playHaptic } from '@/native/haptics';

type FillType = 'solid' | GradientKind;

const FILL_TYPES: FillType[] = ['solid', 'linear', 'radial'];
const HUE_TRACK =
  'linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)';
const NO_SWATCHES: string[] = [];

interface EyeDropper {
  open: () => Promise<{ sRGBHex: string }>;
}
type EyeDropperWindow = Window & { EyeDropper?: new () => EyeDropper };

const noSubscription = () => () => {};
/** Chrome and Edge on a computer. */
const useHasEyeDropper = () =>
  useSyncExternalStore(
    noSubscription,
    () => 'EyeDropper' in window,
    () => false,
  );

/** What a screen reader calls a swatch: its hex, a gradient's first ones. */
const nameOf = (swatch: string, gradientName: string) => {
  const read = readValue(swatch);

  if (read?.gradient) {
    const hexes = read.gradient.stops.map((stop) => toHex(stop.color));

    return [gradientName, ...hexes.slice(0, 4)].join(', ');
  }

  const { a } = read?.color ?? BLACK;
  const hex = valueToHex(swatch);

  return a < 1 ? `${hex}, ${Math.round(a * 100)}%` : `${hex}`;
};

export interface ColorPickerProps {
  /**
   * A colour as themes store it: `h s% l%`, `h s% l% a` or a CSS gradient
   * (hex, rgb and hsl are read too). Give the picker a `key` per field, so
   * one field's picked stop isn't the next one's.
   */
  value: string | undefined;
  /** Every 40 ms at most while it changes, and never without a change. */
  onChange: (value: string) => void;
  /**
   * Once per finished change, after its last `onChange`: a drag, a typed or
   * pasted colour, a swatch, a run of arrow keys.
   */
  onChangeEnd?: () => void;
  /** Shown while `value` is missing or can't be read. */
  defaultValue?: string;
  allowGradient?: boolean;
  /** Offers opacity. Without it every change is an opaque colour. */
  allowAlpha?: boolean;
  /** Colours to offer, as stored; gradients only show where they're allowed. */
  swatches?: string[];
  swatchesLabel?: string;
  /** One column in the phones' order: the colour area comes last. */
  compact?: boolean;
  /** Under the hex field and the swatches. */
  children?: ReactNode;
}

const ColorPicker = ({
  value,
  onChange,
  onChangeEnd,
  defaultValue,
  allowGradient = false,
  allowAlpha = false,
  swatches = NO_SWATCHES,
  swatchesLabel,
  compact = false,
  children,
}: ColorPickerProps) => {
  const t = useTranslations('common.colorPicker');
  const hasEyeDropper = useHasEyeDropper();
  const { live, change, end, settle } = useEditedValue(
    value,
    onChange,
    onChangeEnd,
  );

  const shown = useMemo(
    () => readValue(live) ?? readValue(defaultValue) ?? { color: BLACK },
    [live, defaultValue],
  );
  const gradient = allowGradient ? shown.gradient : undefined;
  const fillType: FillType = gradient?.kind ?? 'solid';

  const [pickedStop, setPickedStop] = useState(0);
  const index = gradient ? Math.min(pickedStop, gradient.stops.length - 1) : 0;
  const color = shown.gradient?.stops[index].color ?? shown.color ?? BLACK;
  const hex = toHex(color);

  // Where the thumbs are: black and grey don't say.
  const [thumbs, setThumbs] = useState(() => ({ hex, hsv: toHsv(color) }));
  const hsv = thumbs.hex === hex ? thumbs.hsv : toHsv(color, thumbs.hsv);

  if (thumbs.hex !== hex) setThumbs({ hex, hsv });

  /** To go back to after a look at another type. */
  const lastGradient = useRef<{ solid: string; gradient: string } | null>(null);
  const lines = useRef<Partial<Record<GradientKind, string>>>({});

  const apply = (next: string) => {
    if (normalizeValue(next) !== normalizeValue(live)) change(next);
  };
  const applyColor = (next: Color) => {
    const usable = allowAlpha ? next : { ...next, a: 1 };

    apply(
      gradient
        ? writeGradient(setStopColor(gradient, index, usable))
        : writeColor(usable),
    );
  };
  /** A new colour keeps the opacity, unless nothing could be seen of it. */
  const applySolid = (next: Color) => applyColor({ ...next, a: color.a || 1 });

  const moveThumbs = (next: Hsv) => {
    const nextColor = fromHsv(next, 1);

    setThumbs({ hex: toHex(nextColor), hsv: next });
    applySolid(nextColor);
  };

  const applyText = (text: string, isFinal: boolean) => {
    const typed = readTypedColor(text);

    if (!typed || (typed.isShort && !isFinal)) return false;

    if (typed.hasAlpha) applyColor(typed.color);
    else applySolid(typed.color);

    return true;
  };

  const pickFromScreen = async () => {
    const { EyeDropper } = window as EyeDropperWindow;

    if (!EyeDropper) return;

    try {
      const { sRGBHex } = await new EyeDropper().open();

      onScreenColor(sRGBHex);
    } catch {
      // Escape.
    }
  };
  const onScreenColor = useStable((picked: string) => {
    applyText(picked, true);
    end();
  });

  const setFillType = (type: FillType) => {
    if (type === fillType) return;

    playHaptic({ id: 'selection' });

    if (type === 'solid') {
      const solid = writeColor(allowAlpha ? color : { ...color, a: 1 });

      lastGradient.current = {
        solid,
        gradient: writeGradient(gradient as Gradient),
      };
      apply(solid);
    } else {
      const kept =
        lastGradient.current?.solid === live
          ? readGradient(lastGradient.current?.gradient ?? '')
          : null;
      const from = gradient ?? kept;

      if (from) lines.current[from.kind] = from.line;
      else setPickedStop(0);

      apply(
        writeGradient(
          from
            ? setKind(from, type, lines.current[type])
            : gradientFrom(allowAlpha ? color : { ...color, a: 1 }, type),
        ),
      );
    }
    end();
  };

  const editStops = useStable((edit: StopEdit) => {
    setPickedStop(edit.index);
    apply(writeGradient(edit.gradient));
  });
  const addHalfway = useStable(() => {
    if (!gradient) return;

    editStops(addStop(gradient, nextFreePlace(gradient, index)));
    end();
  });
  const removePicked = useStable(() => {
    if (!gradient) return;

    editStops(removeStop(gradient, index));
    end();
  });
  const turnTo = useStable((degrees: number) => {
    if (gradient) apply(writeGradient(setAngle(gradient, degrees)));
  });

  const pickSwatch = useStable((swatch: string) => {
    const picked = readValue(swatch);

    if (picked?.color) {
      applyColor(picked.color);
    } else {
      setPickedStop(0);
      apply(toStoredValue(swatch) ?? swatch);
    }
    end();
  });

  const offered = useMemo(() => {
    const seen = new Set<string>();

    return swatches.flatMap((swatch) => {
      const read = readValue(swatch);

      if (!read || (read.gradient && !allowGradient)) return [];

      const isUsable = read.gradient || allowAlpha;
      const usable = isUsable ? swatch : writeColor({ ...read.color, a: 1 });
      const look = lookOf(usable);

      if (seen.has(look.exact)) return [];

      seen.add(look.exact);

      return [{ value: usable, name: nameOf(usable, t('gradient')), look }];
    });
  }, [swatches, allowGradient, allowAlpha, t]);

  // The value's own swatch, and in a gradient the picked stop's too.
  const inUse = [
    readValue(live) ? live : defaultValue,
    gradient && writeColor(color),
  ]
    .filter((used) => used !== undefined)
    .map((used) => {
      const look = lookOf(used);

      return (
        offered.find((swatch) => swatch.look.exact === look.exact) ??
        offered.find((swatch) => isSameLook(swatch.look, look))
      )?.value;
    });
  const inUseKey = inUse.join();
  const shownSwatches = useMemo(
    () =>
      offered.map(({ value: swatch, name }) => ({
        value: swatch,
        name,
        isOn: inUse.includes(swatch),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [offered, inUseKey],
  );

  const spectrum = (
    <div key="spectrum" className="dp-cp-spectrum">
      <ColorArea
        hsv={hsv}
        hex={hex}
        labels={{
          area: t('area'),
          saturation: t('saturation'),
          brightness: t('brightness'),
        }}
        onChange={moveThumbs}
        onEnd={end}
        onStep={settle}
      />
      <ChannelSlider
        label={t('hue')}
        value={hsv.h}
        max={360}
        valueText={`${Math.round(hsv.h)}°`}
        track={HUE_TRACK}
        onChange={(h) => moveThumbs({ ...hsv, h })}
        onEnd={end}
        onStep={settle}
      />
      {allowAlpha && (
        <ChannelSlider
          label={t('opacity')}
          value={color.a * 100}
          max={100}
          valueText={`${Math.round(color.a * 100)}%`}
          track={`linear-gradient(90deg, transparent, ${hex}), var(--dp-cp-checks)`}
          onChange={(a) => applyColor({ ...color, a: Math.round(a) / 100 })}
          onEnd={end}
          onStep={settle}
        />
      )}
    </div>
  );

  const fields = (
    <div key="fields" className="dp-cp-fields">
      {allowGradient && (
        <div
          role="radiogroup"
          aria-label={t('type')}
          className="dp-cp-types dp-sim-seg"
          onKeyDown={(event) => {
            const by = {
              ArrowRight: 1,
              ArrowDown: 1,
              ArrowLeft: -1,
              ArrowUp: -1,
            }[event.key];

            if (!by) return;

            event.preventDefault();

            const at = FILL_TYPES.indexOf(fillType) + by + FILL_TYPES.length;
            const next = at % FILL_TYPES.length;

            setFillType(FILL_TYPES[next]);
            event.currentTarget.querySelectorAll('button')[next].focus();
          }}
        >
          {FILL_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={type === fillType}
              tabIndex={type === fillType ? 0 : -1}
              className={type === fillType ? 'is-on' : ''}
              onClick={() => setFillType(type)}
            >
              {t(type)}
            </button>
          ))}
        </div>
      )}
      {gradient && (
        <>
          <GradientBar
            gradient={gradient}
            index={index}
            labels={{
              stops: t('stops'),
              stop: (number) => t('stop', { number }),
            }}
            onPick={setPickedStop}
            onEdit={editStops}
            onRemove={removePicked}
            onEnd={end}
            onStep={settle}
          />
          <GradientTools
            canRemove={gradient.stops.length > MIN_STOPS}
            angle={
              gradient.kind === 'linear' ? gradientAngle(gradient) : undefined
            }
            onAdd={addHalfway}
            onRemove={removePicked}
            onAngle={turnTo}
            onEnd={end}
            onStep={settle}
          />
        </>
      )}
      <div className="dp-cp-hex">
        <label className="dp-cp-field">
          <span>
            {gradient ? t('stopHex', { number: index + 1 }) : t('hex')}
          </span>
          <DraftInput
            autoCapitalize="characters"
            value={hex}
            onText={applyText}
            onEnd={end}
          />
        </label>
        {hasEyeDropper && (
          <button
            type="button"
            className="dp-cp-dropper"
            aria-label={t('pickFromScreen')}
            title={t('pickFromScreen')}
            onClick={pickFromScreen}
          >
            <Pipette className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        )}
      </div>
      {shownSwatches.length > 0 && (
        <Swatches
          label={swatchesLabel}
          swatches={shownSwatches}
          onPick={pickSwatch}
        />
      )}
      {children}
    </div>
  );

  return (
    <div className={`dp-cp ${compact ? 'is-compact' : ''}`}>
      {compact ? [fields, spectrum] : [spectrum, fields]}
    </div>
  );
};

export default ColorPicker;
