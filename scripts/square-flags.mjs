#!/usr/bin/env node
/**
 * Copies the square (1:1) flags of flag-icons (https://github.com/lipis/flag-icons,
 * MIT) into public/flags-shapes/1x1/<code>.svg, one for every country flag in
 * public/flags/. Round and square flag shapes draw these instead of cropping
 * the rectangular flag, which cut emblems near the hoist in half (Malta's
 * cross, Slovenia's shield, Liechtenstein's crown).
 *
 * flag-icons' colours differ from public/flags/ for some countries, usually
 * further from the official specs (Germany's pure red, Hungary, Estonia,
 * Romania). RECOLOR swaps them for the colours of our rectangular flags, so a
 * country looks the same whatever the flag shape.
 *
 *   npm pack flag-icons && tar xzf flag-icons-*.tgz
 *   node scripts/square-flags.mjs <path to package/flags/1x1>
 *
 * Run from the package root. Countries flag-icons doesn't have (Yugoslavia,
 * Serbia and Montenegro, the preset flags) keep the cropped rectangle:
 * getFlagPath lists them in NO_SQUARE_FLAG.
 */
import fs from 'node:fs';
import path from 'node:path';

const FLAGS_DIR = 'public/flags';
const OUT_DIR = 'public/flags-shapes/1x1';

/** flag-icons colour → the colour public/flags/<code>.svg uses. */
const RECOLOR = {
  az: { '#3f9c35': '#509e2f', '#ed2939': '#ef3340', '#00b9e4': '#00b5e2' },
  ba: { '#009': '#002395', '#fc0': '#fecb00' },
  be: { '#ffd90c': '#fdda25', '#f31830': '#ef3340' },
  cy: { '#435125': '#4e5b31', '#d47600': '#d57800' },
  de: { red: '#d00', '#fc0': '#ffce00' },
  ee: { '#1791ff': '#0072ce' },
  fr: { '#000091': '#002395', '#e1000f': '#ed2939' },
  hu: { '#d43516': '#ce2939', '#388d00': '#477050' },
  ie: { '#009a49': '#169b62', '#ff7900': '#ff883e' },
  is: { '#003897': '#02529c', '#d72828': '#dc1e35' },
  lv: { '#981e32': '#9d2235' },
  mc: { '#f31830': '#ce1126' },
  md: { '#00319c': '#0046ae', '#ffde00': '#ffd200', '#de2110': '#cc092f' },
  mk: { '#d20000': '#d82126', '#ffe600': '#f8e92e' },
  no: { '#ed2939': '#ba0c2f', '#002664': '#00205b' },
  ro: { '#00319c': '#002b7f', '#ffde00': '#fcd116', '#de2110': '#ce1126' },
  se: { '#005293': '#006aa7', '#fecb00': '#fecc00' },
  sm: { '#19b6ef': '#5eb6e4' },
  ua: { '#0057b8': '#005bbb', gold: '#ffd500' },
};

const [, , source] = process.argv;

if (!source || !fs.existsSync(source)) {
  console.error('Usage: node scripts/square-flags.mjs <flag-icons flags/1x1>');
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const missing = [];
let copied = 0;

for (const file of fs.readdirSync(FLAGS_DIR).sort()) {
  if (!file.endsWith('.svg')) continue;
  const from = path.join(source, file);

  if (!fs.existsSync(from)) {
    missing.push(file.replace(/\.svg$/, ''));
    continue;
  }

  let svg = fs.readFileSync(from, 'utf8');
  const code = file.replace(/\.svg$/, '');

  for (const [was, now] of Object.entries(RECOLOR[code] ?? {})) {
    const attr = new RegExp(`((?:fill|stroke|stop-color)=")${was}"`, 'gi');
    const count = svg.match(attr)?.length ?? 0;

    if (!count) console.warn(`${code}: ${was} not found, flag-icons changed?`);
    svg = svg.replace(attr, `$1${now}"`);
  }

  fs.writeFileSync(path.join(OUT_DIR, file), svg);
  copied += 1;
}

// MIT asks for the notice to travel with the files (credited on /about too).
const license = path.join(source, '../../LICENSE');

if (fs.existsSync(license)) {
  fs.copyFileSync(license, path.join(OUT_DIR, 'LICENSE'));
}

console.log(`Copied ${copied} flags into ${OUT_DIR}.`);
console.log(
  `Not in flag-icons (keep them in NO_SQUARE_FLAG): ${missing.join(' ')}`,
);
