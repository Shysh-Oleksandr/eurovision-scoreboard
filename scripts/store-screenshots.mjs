#!/usr/bin/env node
/**
 * App Store and Google Play screenshots: the real app (the static export)
 * captured at each store's size, framed and captioned in every app language
 * (docs/store-submission.md §6).
 *
 *   yarn build:native                       # once, and after UI changes
 *   yarn store-screenshots                  # every device, language and scene
 *   yarn store-screenshots --device iphone --locale en,de --scene winner
 *   yarn store-screenshots --device og,play-feature   # the banners only
 *   yarn store-screenshots --jobs 3         # browsers open at a time
 *
 * Output: assets/store/screenshots/<locale>/<device>/<NN>-<scene>.png
 * (gitignored), and the banners (the website's link preview, English only,
 * and Play's feature graphic) as <locale>/<banner>/<file> from a desktop
 * capture (scene `banner`). The signed-in scene (setup) needs Docker and the
 * sibling douze-points-backend checkout: a throwaway backend is started for
 * it and stopped at the end. Nothing is written to production.
 */
import {
  createReadStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import {
  BANNER_SESSION,
  SESSIONS,
  runSession,
  seedAccount,
} from './store-screenshots/app.mjs';
import { startBackend } from './store-screenshots/backend.mjs';
import { composeBanners } from './store-screenshots/banners.mjs';
import {
  BANNER_CAPTURE,
  BANNERS,
  DEVICES,
  LOCALES,
} from './store-screenshots/devices.mjs';
import { SLIDES, composeFrames, slideFile } from './store-screenshots/frame.mjs';

const OUT_DIR = 'out';
const SCREENSHOTS_DIR = 'assets/store/screenshots';
const SCENES = [...SLIDES.map(([scene]) => scene), 'banner'];

const args = process.argv.slice(2);
const listArg = (name, all) => {
  const i = args.indexOf(`--${name}`);

  if (i === -1) return all;
  const picked = args[i + 1].split(',');
  const unknown = picked.filter((value) => !all.includes(value));

  if (unknown.length) {
    console.error(`Unknown ${name} "${unknown}", expected ${all.join(', ')}`);
    process.exit(1);
  }

  return picked;
};
const deviceNames = listArg('device', [
  ...Object.keys(DEVICES),
  ...Object.keys(BANNERS),
]);
const locales = listArg('locale', Object.keys(LOCALES));
const scenes = listArg('scene', SCENES);
const jobs = Number(args.includes('--jobs') ? args[args.indexOf('--jobs') + 1] : 3);
const keepRaw = args.includes('--keep-raw');

if (!existsSync(`${OUT_DIR}/index.html`)) {
  console.error(`No ${OUT_DIR}/index.html: run yarn build:native first`);
  process.exit(1);
}

// --- Static server ---------------------------------------------------------

const MIME = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

/** Serves out/ like Capacitor: paths without an extension get index.html. */
const serveExport = async () => {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(
      OUT_DIR,
      path.extname(pathname) ? pathname : 'index.html',
    );

    if (!existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404).end();

      return;
    }
    res.writeHead(200, {
      'content-type': MIME[path.extname(file)] ?? 'application/octet-stream',
    });
    createReadStream(file).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, resolve));

  return { server, url: `http://localhost:${server.address().port}` };
};

// --- Run -------------------------------------------------------------------

let running = 0;
const waiting = [];

/** Runs `work` once fewer than `--jobs` browsers are open. */
const inSlot = async (work) => {
  if (running >= Math.max(1, jobs)) {
    await new Promise((resolve) => waiting.push(resolve));
  } else {
    running += 1;
  }
  try {
    return await work();
  } finally {
    // The slot goes straight to the next in line.
    if (waiting.length) waiting.shift()();
    else running -= 1;
  }
};

const { server, url } = await serveExport();
const rawRoot = mkdtempSync(path.join(os.tmpdir(), 'dp-store-raw-'));
const frameDevices = deviceNames.filter((name) => DEVICES[name]);
const sessions = SESSIONS.filter((s) => s.scenes.some((scene) => scenes.includes(scene)));
const needsAccount = frameDevices.length > 0 && sessions.some((s) => s.account);
/** Banners picked for a locale (one desktop capture makes all of them). */
const bannersFor = (locale) =>
  scenes.includes('banner')
    ? deviceNames.filter(
        (name) => BANNERS[name] && (!BANNERS[name].locales || BANNERS[name].locales.includes(locale)),
      )
    : [];
const failures = [];
let backend;

/** One store slot in one language: every picked scene, framed. */
const runDevice = async ({ device: deviceName, locale }) => {
  const device = DEVICES[deviceName];
  const rawDir = path.join(rawRoot, locale, deviceName);
  const outDir = path.join(SCREENSHOTS_DIR, locale, deviceName);

  mkdirSync(rawDir, { recursive: true });
  mkdirSync(outDir, { recursive: true });
  const runScene = async (spec) => {
    const started = Date.now();

    try {
      await runSession(spec, { url, device, locale, rawDir, scenes });
      console.log(`  ${locale} ${deviceName} ${spec.name} (${Math.round((Date.now() - started) / 1000)} s)`);
    } catch (error) {
      failures.push(`${locale} ${deviceName} ${spec.name}: ${error.message.split('\n')[0]}`);
      console.error(`  ${locale} ${deviceName} ${spec.name} FAILED (debug image in ${rawDir})`);
    }
  };

  await Promise.all(sessions.map((spec) => inSlot(() => runScene(spec))));
  const written = await inSlot(() =>
    composeFrames({ device, locale, rawDir, outDir, scenes }),
  );
  // Slides since dropped or renumbered: the upload takes the whole folder.
  const current = SLIDES.map((_, index) => slideFile(index));

  for (const file of readdirSync(outDir)) {
    if (/^\d\d-.+\.png$/.test(file) && !current.includes(file)) {
      rmSync(path.join(outDir, file));
    }
  }

  console.log(`${locale} ${deviceName}: ${written.length} screenshots in ${outDir}`);
};

/** The banners of one language, from one desktop capture. */
const runBanners = async ({ locale, names }) => {
  const rawDir = path.join(rawRoot, locale, 'banner');
  const started = Date.now();

  mkdirSync(rawDir, { recursive: true });
  try {
    await runSession(BANNER_SESSION, { url, device: BANNER_CAPTURE, locale, rawDir, scenes });
    console.log(`  ${locale} banner (${Math.round((Date.now() - started) / 1000)} s)`);
  } catch (error) {
    failures.push(`${locale} banner: ${error.message.split('\n')[0]}`);
    console.error(`  ${locale} banner FAILED (debug image in ${rawDir})`);

    return;
  }
  const written = await composeBanners({
    locale,
    rawDir,
    outRoot: path.join(SCREENSHOTS_DIR, locale),
    names,
  });

  console.log(`${locale}: ${written.join(', ')}`);
};

try {
  if (needsAccount) {
    backend = await startBackend();
    console.log('seeding the test account');
    const seedDir = path.join(rawRoot, 'seed');

    mkdirSync(seedDir, { recursive: true });
    await seedAccount({ url, device: DEVICES.iphone, locale: 'en', rawDir: seedDir });
  }

  const tasks = [
    ...(sessions.length ? frameDevices : []).flatMap((device) =>
      locales.map((locale) => ({ device, locale })),
    ),
    ...locales
      .map((locale) => ({ locale, names: bannersFor(locale) }))
      .filter(({ names }) => names.length),
  ];

  await Promise.all(
    tasks.map((task) =>
      task.names ? inSlot(() => runBanners(task)) : runDevice(task),
    ),
  );
} finally {
  backend?.stop();
  server.close();
  if (failures.length || keepRaw) {
    console.log(`Raw captures kept in ${rawRoot}`);
  } else {
    rmSync(rawRoot, { recursive: true, force: true });
  }
}

if (failures.length) {
  console.error(`\n${failures.length} failed:\n${failures.join('\n')}`);
  process.exit(1);
}
