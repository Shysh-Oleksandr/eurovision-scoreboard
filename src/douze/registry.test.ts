import { readFileSync } from 'fs';
import path from 'path';

import { describe, expect, it } from 'vitest';

import {
  DOUZE_SPEC_MODES,
  getDouzeMoveDelayMs,
  getDouzeOptionsSupport,
  getDouzeSpec,
} from './registry';

import { DOUZE_ANIMATIONS } from '@/components/setup/widgets-section/custom-themes/animations/douzeStills';
import { SUPPORTED_LOCALES } from '@/i18n/catalog';
import { DOUZE_POINTS_ANIMATION_MODES } from '@/theme/themeSpecifics';

/**
 * Checks every registered spec, so a new animation gets them by being
 * registered (the add-douze-animation skill).
 */
describe.each(DOUZE_SPEC_MODES)('the %s spec', (mode) => {
  const spec = getDouzeSpec(mode)!;

  it('is registered under its own id, as a mode themes may store', () => {
    expect(spec.id).toBe(mode);
    // Without it, sanitizeThemeSpecifics drops the mode from themes.
    expect(DOUZE_POINTS_ANIMATION_MODES).toContain(mode);
  });

  it('has unique layers that stay inside its duration', () => {
    const ids = spec.layers.map((layer) => layer.id);

    expect(new Set(ids).size).toBe(ids.length);
    spec.layers.forEach((layer) => {
      layer.keyframes.forEach((frame) => {
        expect(frame.t).toBeGreaterThanOrEqual(0);
        expect(frame.t).toBeLessThanOrEqual(spec.durationMs);
      });
    });
  });

  it('keeps the curved edge the total draws over a copied 12 box', () => {
    // Without the cut, the copy ends in a straight line over the total.
    spec.layers.forEach((layer) => {
      if (layer.kind !== 'clone' || layer.source !== 'lastPoints') return;

      expect(layer.clipTo, layer.id).toBeDefined();
      expect(layer.cutBy, layer.id).toContain('total');
    });
  });

  it('defines every colour it uses', () => {
    const used = new Set(
      [...JSON.stringify(spec.layers).matchAll(/var\(--douze-([\w-]+)\)/g)].map(
        (match) => match[1],
      ),
    );

    used.forEach((key) => expect(spec.palette).toHaveProperty(key));
    // The fallback when the row's colours can't be read.
    if (spec.paletteFrom) {
      ['c1', 'c2', 'c3', 'glow'].forEach((key) =>
        expect(spec.palette).toHaveProperty(key),
      );
    }
  });

  it('clips every layer that uses a window or cuts', () => {
    // Both are ignored without clipTo.
    spec.layers.forEach((layer) => {
      const usesWindow = layer.keyframes.some(
        (frame) =>
          frame.windowLeft !== undefined || frame.windowRight !== undefined,
      );

      if (usesWindow || layer.cutBy || layer.aroundFlag) {
        expect(layer.clipTo, layer.id).toBeTruthy();
      }
    });
  });

  it('keeps the parts it takes over on low-performance devices', () => {
    // A copy that hides the real part is part of the row, not decoration.
    spec.layers
      .filter((layer) => layer.kind === 'clone' && layer.hideSource)
      .forEach((layer) => expect(layer.heavy, layer.id).toBeFalsy());
  });

  it('lists every part its layers belong to, and only those', () => {
    const groups = new Set(
      spec.layers.map((layer) => layer.group).filter(Boolean),
    );

    expect([...groups].sort()).toEqual([...(spec.parts ?? [])].sort());
  });

  it('makes the board wait for it when the row climbs afterwards', () => {
    if (spec.reorder === 'after') {
      expect(getDouzeMoveDelayMs(mode)).toBeGreaterThan(spec.durationMs);
    }
  });

  it('moves the board mid-animation only when it plays first', () => {
    if (spec.moveAtMs === undefined) {
      // A row hidden mid-way needs the board to move it then.
      expect(spec.reorder).not.toBe('during');

      return;
    }

    // `after` specs make the board wait for the end anyway.
    expect(spec.reorder).not.toBe('after');
    expect(spec.moveAtMs).toBeGreaterThan(0);
    expect(spec.moveAtMs).toBeLessThan(spec.durationMs);
    expect(getDouzeMoveDelayMs(mode, null, 'flip')).toBe(spec.moveAtMs);
    // With `before`, a teleporting board moves first and the animation
    // plays at the new place; with `during`, it moves the hidden row too.
    expect(getDouzeMoveDelayMs(mode, null, 'teleport')).toBe(
      spec.reorder === 'during' ? spec.moveAtMs : 1000,
    );
  });

  it('plays its moving and staying layers only on a row that moves', () => {
    const tagged = spec.layers.filter((layer) => layer.when);

    // Only an animation that moves the row mid-way can tell the cases apart.
    if (tagged.length > 0) expect(spec.reorder).toBe('during');
  });

  it('draws slabs around a part layer of its own', () => {
    spec.layers.forEach((layer) => {
      if (
        layer.kind !== 'canvas' ||
        (layer.painter.type !== 'slabSides' &&
          layer.painter.type !== 'slabLines')
      ) {
        return;
      }

      const { follow } = layer.painter;
      const followed = spec.layers.find((other) => other.id === follow);

      expect(followed?.kind, layer.id).toBe('part');
      // The sides go wherever the part does: they can't be switched off
      // while it still moves.
      expect(followed?.group, layer.id).toBeUndefined();
    });
  });

  it('places a part layer on the part it moves', () => {
    spec.layers.forEach((layer) => {
      if (layer.kind !== 'part') return;

      expect(layer.box, layer.id).toEqual({ anchor: layer.part });
      // The real part plays its whole run: it's the row, not decoration.
      expect(layer.heavy, layer.id).toBeFalsy();
      expect(layer.group, layer.id).toBeUndefined();
    });
  });
});

describe('douze modes', () => {
  it('leaves the hand-written variants to their components', () => {
    expect(getDouzeSpec('heartsGrid')).toBeNull();
    expect(getDouzeMoveDelayMs('heartsGrid')).toBe(1000);
  });

  it('all have something to customize', () => {
    DOUZE_POINTS_ANIMATION_MODES.forEach((mode) =>
      expect(getDouzeOptionsSupport(mode), mode).not.toBeNull(),
    );
  });

  it('are listed by the year they recreate, newest first in the theme editor', () => {
    const years = DOUZE_ANIMATIONS.map(({ year }) => year);

    expect(DOUZE_ANIMATIONS).toHaveLength(DOUZE_POINTS_ANIMATION_MODES.length);
    expect(years).toEqual([...years].sort((a, b) => b - a));
    // Every still is inside its animation.
    DOUZE_ANIMATIONS.forEach(({ mode, atMs }) => {
      const spec = getDouzeSpec(mode);

      if (spec) expect(atMs, mode).toBeLessThan(spec.durationMs);
    });
  });

  it('have labels in every language (the theme editor lists them all)', () => {
    const messagesDir = path.join(__dirname, '..', '..', 'messages');

    SUPPORTED_LOCALES.forEach((locale) => {
      const messages = JSON.parse(
        readFileSync(path.join(messagesDir, `${locale}.json`), 'utf8'),
      );
      const labels = messages.widgets?.themes?.editor?.animations?.names ?? {};

      DOUZE_POINTS_ANIMATION_MODES.forEach((mode) =>
        expect(labels[mode], `${locale}: ${mode}`).toEqual(expect.any(String)),
      );

      // The parts a custom theme can switch off (the theme editor).
      const partLabels =
        messages.widgets?.themes?.editor?.animations?.parts ?? {};

      DOUZE_POINTS_ANIMATION_MODES.forEach((mode) =>
        getDouzeOptionsSupport(mode)?.parts.forEach((part) =>
          expect(partLabels[part], `${locale}: ${part}`).toEqual(
            expect.any(String),
          ),
        ),
      );

      if (
        DOUZE_POINTS_ANIMATION_MODES.some(
          (mode) => getDouzeOptionsSupport(mode)?.coverFlag,
        )
      ) {
        expect(
          messages.widgets?.themes?.editor?.animations?.coverFlag,
          `${locale}: coverFlag`,
        ).toEqual(expect.any(String));
      }

      // The theme colours each animation shows there.
      const colorLabels =
        messages.widgets?.themes?.editor?.animations?.colorFields ?? {};

      DOUZE_POINTS_ANIMATION_MODES.forEach((mode) =>
        getDouzeOptionsSupport(mode)?.themeColors.forEach(({ label }) =>
          expect(colorLabels[label], `${locale}: ${label}`).toEqual(
            expect.any(String),
          ),
        ),
      );
    });
  });
});
