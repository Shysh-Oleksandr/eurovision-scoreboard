/**
 * Builds src/data/countries/flagColors.generated.ts: up to three colours of
 * every built-in flag, for designs that take a picked country's colours
 * (docs/graphics-studio.md, "Colours that follow the country").
 *
 * The order and the shares come from the flag's file. A colour the 2026 heart
 * has in another hue is taken from the heart, because a design shows the heart
 * on these colours (North Macedonia's yellow).
 * CORRECTIONS are made by eye: run with --sheet <folder> for a page with
 * every heart beside its colours.
 *
 * Run: yarn gen:flag-colors [--sheet <folder>]
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';

import sharp from 'sharp';

import {
  orderFlagColors,
  pickDominantColors,
} from '../src/helpers/dominantColors';
import { hueDelta, oklchFromRgb, parseCssColorToRgb } from '../src/theme/oklch';

const ROOT = path.join(__dirname, '..');
const FLAGS = path.join(ROOT, 'public', 'flags');
const HEARTS = path.join(ROOT, 'public', 'hostingCountryLogos', '2026-white');
const OUT = path.join(
  ROOT,
  'src',
  'data',
  'countries',
  'flagColors.generated.ts',
);

/** Looked at beside the heart, and better by hand. */
const CORRECTIONS: Record<string, string[]> = {
  // The flag's file has another green than every heart; red opens the scale.
  BG: ['#cd0000', '#009a00', '#f9f9f9'],
  // Small on the flag, but its colours.
  CN: ['#ee1c25', '#ffde00', '#ffffff'],
  KR: ['#cd2e3a', '#0047a0', '#ffffff'],
  // The sun is a warmer yellow on the heart.
  MK: ['#d82126', '#f9d616'],
  MA: ['#c1272d', '#006233', '#ffffff'],
  // The Rest of the World's heart is purple, its flag blue.
  WW: ['#5a22a9', '#ffffff'],
};

/** The flag's red and the heart's red, but not its red and its orange. */
const SAME_COLOUR = 90;

const rgb = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const distance = (a: string, b: string) => {
  const [x, y] = [rgb(a), rgb(b)];

  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

/** Hues further apart than this are seen side by side. */
const SAME_HUE = 5;

/**
 * The flag's colour beside the heart: the heart's where the hue is another
 * one, else whichever of the two is more vivid.
 */
const matched = (flag: string, heart: string) => {
  const [a, b] = [flag, heart].map((hex) =>
    oklchFromRgb(parseCssColorToRgb(hex)!),
  );

  // White, black and grey.
  if (a.C < 0.04) return flag;
  const apart = Math.abs(hueDelta(a.H ?? 0, b.H ?? 0));

  return apart > SAME_HUE || b.C > a.C ? heart : flag;
};

const pixels = async (svg: string, width: number, height: number) =>
  sharp(Buffer.from(svg), { density: 200 })
    .resize(width, height, { fit: 'fill', kernel: 'nearest' })
    .ensureAlpha()
    .raw()
    .toBuffer();

const colorsOf = async (code: string): Promise<string[]> => {
  const flag = pickDominantColors(
    await pixels(
      readFileSync(path.join(FLAGS, `${code.toLowerCase()}.svg`), 'utf8'),
      192,
      120,
    ),
  );
  const heartFile = path.join(HEARTS, `${code}.svg`);

  if (!existsSync(heartFile)) return orderFlagColors(flag);
  // The white outline is the heart's, not the flag's.
  const heart = pickDominantColors(
    await pixels(
      readFileSync(heartFile, 'utf8').replace(
        /<path[^>]*class="cls-1"[^>]*\/>/,
        '',
      ),
      227,
      234,
    ),
    { max: 10, minShare: 0.03, minDistance: 24 },
  );

  return orderFlagColors(
    flag.map((color) => {
      const [nearest] = [...heart].sort(
        (a, b) => distance(a, color) - distance(b, color),
      );

      return nearest && distance(nearest, color) < SAME_COLOUR
        ? matched(color, nearest)
        : color;
    }),
  );
};

const sheet = async (all: [string, string[]][], folder: string) => {
  const cell = { w: 170, h: 96 };
  const cols = 9;
  const parts = all.map(([code, colors], i) => {
    const x = (i % cols) * cell.w;
    const y = Math.floor(i / cols) * cell.h;
    const file = path.join(HEARTS, `${code}.svg`);
    const src = existsSync(file)
      ? file
      : path.join(FLAGS, `${code.toLowerCase()}.svg`);
    const data = readFileSync(src).toString('base64');

    return `<image href="data:image/svg+xml;base64,${data}" x="${x + 6}" y="${
      y + 6
    }" width="72" height="72"/>${colors
      .map(
        (c, k) =>
          `<rect x="${x + 84}" y="${
            y + 6 + k * 24
          }" width="70" height="23" fill="${c}"/>`,
      )
      .join('')}<text x="${x + 8}" y="${
      y + 92
    }" font-family="Helvetica" font-size="12" fill="#fff">${code}</text>`;
  });
  const rows = Math.ceil(all.length / cols);
  const perSheet = 11;

  for (let s = 0; s * perSheet < rows; s += 1) {
    const top = s * perSheet * cell.h;
    const height = Math.min(perSheet, rows - s * perSheet) * cell.h;

    // eslint-disable-next-line no-await-in-loop
    await sharp(
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${
          cols * cell.w
        }" height="${height}" viewBox="0 ${top} ${
          cols * cell.w
        } ${height}"><rect y="${top}" width="100%" height="${height}" fill="#777"/>${parts.join(
          '',
        )}</svg>`,
      ),
      { unlimited: true },
    )
      .png()
      .toFile(path.join(folder, `flag-colors-${s + 1}.png`));
  }
};

const main = async () => {
  const codes = readdirSync(FLAGS)
    .filter((f) => f.endsWith('.svg'))
    .map((f) => f.slice(0, -4).toUpperCase())
    .filter((code) => /^[A-Z]{2}(-[A-Z]{3})?$/.test(code))
    .sort();
  const all = await Promise.all(
    codes.map(
      async (code): Promise<[string, string[]]> => [
        code,
        CORRECTIONS[code] ?? (await colorsOf(code)),
      ],
    ),
  );
  const key = (code: string) => (/^\w+$/.test(code) ? code : `'${code}'`);
  const lines = all.map(
    ([code, colors]) =>
      `  ${key(code)}: [${colors.map((c) => `'${c}'`).join(', ')}],`,
  );

  writeFileSync(
    OUT,
    `/* Written by \`yarn gen:flag-colors\`. Don't edit: corrections go into the script. */
export const FLAG_COLORS: Record<string, readonly string[]> = {
${lines.join('\n')}
};
`,
  );
  console.log(`${all.length} flags`);
  const at = process.argv.indexOf('--sheet');

  if (at > 0) await sheet(all, process.argv[at + 1]);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
