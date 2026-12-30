// Summarizes a dump from dump.mjs for triage: groups, sessions (deduped),
// days, the iOS and Android breakdowns, crumbs worth watching, and the
// website reports with frames ready for resolve-stack.mjs.
// Usage: node summarize.mjs <dump.json> [--from ISO] [--to ISO]
import fs from 'fs';

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith('--'));
const flag = (name) => {
  const index = args.indexOf(`--${name}`);

  return index >= 0 ? args[index + 1] : undefined;
};

if (!file) {
  console.error(
    'Usage: node summarize.mjs <dump.json> [--from ISO] [--to ISO]',
  );
  process.exit(1);
}

const from = flag('from') ?? '0000';
const to = flag('to') ?? '9999';
const all = JSON.parse(fs.readFileSync(file, 'utf8')).filter(
  (doc) => doc.createdAt >= from && doc.createdAt < to,
);

// ------------------------------------------------------------ helpers

/** Not crashes (spec.md, How to check). */
const NOT_CRASHES = [
  /^Could not save '.*' to localStorage/,
  /^Board fit loop stopped/,
  /^Live update rolled back/,
  /^DOM repaired:/,
];
const isApp = (doc) => doc.generalInfo?.kind === 'app-crash';
const session = (doc) => doc.generalInfo?.previousSession ?? {};
const ua = (doc) => doc.userDetails?.userAgent ?? '';
const device = (doc) => {
  const agent = ua(doc);
  const model = agent.match(/; ([^;)]+) Build/)?.[1];

  if (model) return model;
  if (agent.includes('iPhone')) return 'iPhone';
  if (agent.includes('iPad')) return 'iPad';
  if (doc.userDetails?.platform === 'MacIntel') return 'Mac/iPad';

  return agent.slice(0, 40);
};
const group = (message) =>
  message
    .replace(/\d{4,}/g, 'N')
    .replace(/https?:\/\/\S+/g, 'URL')
    .slice(0, 100);
/** One crash, however many times it was sent (ticket 12). */
const sessionKey = (doc) =>
  isApp(doc)
    ? doc.generalInfo.reportId ??
      `${ua(doc)}|${session(doc).startedAt}|${doc.message}`
    : `${ua(doc)}|${doc.message}`;
const seconds = (doc) => session(doc).durationS ?? 0;
const crumbs = (doc) => session(doc).crumbs ?? [];
const lastStageCrumb = (doc) =>
  [...crumbs(doc)].reverse().find(([, label]) => label.startsWith('stage:'));
const sinceStage = (doc) => {
  const crumb = lastStageCrumb(doc);

  return crumb && !crumb[1].startsWith('stage:null')
    ? seconds(doc) - crumb[0]
    : null;
};
const count = (items, keyOf) => {
  const counts = new Map();

  for (const item of items) {
    const key = keyOf(item);

    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return [...counts].sort((a, b) => b[1] - a[1]);
};
const show = (pairs, limit = 8) =>
  pairs
    .slice(0, limit)
    .map(([key, n]) => `${key} ${n}`)
    .join(', ') || 'none';
const dedupe = (docs) => {
  const seen = new Set();

  return docs.filter((doc) => {
    const key = sessionKey(doc);

    if (seen.has(key)) return false;
    seen.add(key);

    return true;
  });
};

// ------------------------------------------------------------ totals

const app = all.filter(isApp);
const appSessions = dedupe(app);
const first = all[0]?.createdAt;
const last = all.at(-1)?.createdAt;

console.log(`# Window ${first} → ${last}`);
console.log(
  `${all.length} reports: ${app.length} app crash reports = ${
    appSessions.length
  } sessions, ${all.length - app.length} other`,
);

// ------------------------------------------------------------ groups

console.log('\n# Groups (reports / sessions / devices; * = not a crash)');
const groups = new Map();

for (const doc of all) {
  const key = group(doc.message);

  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(doc);
}
for (const [key, docs] of [...groups].sort(
  (a, b) => b[1].length - a[1].length,
)) {
  const sessions = dedupe(docs).length;
  const devices = new Set(docs.map(ua)).size;
  const bundles = show(
    count(docs, (doc) => doc.userDetails?.appBundle ?? 'web'),
    3,
  );
  const mark = NOT_CRASHES.some((re) => re.test(key)) ? '*' : ' ';

  console.log(
    `${mark} ${String(docs.length).padStart(4)} / ${String(sessions).padStart(
      4,
    )} / ${String(devices).padStart(
      4,
    )}  ${key}  [${bundles}]  ${docs[0].createdAt.slice(5, 10)}→${docs
      .at(-1)
      .createdAt.slice(5, 10)}`,
  );
}

// ------------------------------------------------------------ days

console.log(
  '\n# App crash sessions per day, by the day they ended (late reports included)',
);
const short = (message) =>
  message
    .replace('App crash: ', '')
    .replace(' on screen', '')
    .replace('Android renderer ', 'renderer ')
    .replace('web content process ended', 'iOS web content');
const days = new Map();

for (const doc of appSessions) {
  const day = (session(doc).lastSeenAt ?? doc.createdAt).slice(0, 10);

  if (day < from.slice(0, 10)) continue;
  if (!days.has(day)) days.set(day, []);
  days.get(day).push(doc);
}
for (const [day, docs] of [...days].sort()) {
  console.log(`  ${day}  ${show(count(docs, (doc) => short(doc.message)))}`);
}

// ------------------------------------------------------------ delivery

const late = app.filter(
  (doc) =>
    new Date(doc.createdAt) -
      new Date(session(doc).lastSeenAt ?? doc.createdAt) >
    86_400_000,
);
const withId = app.filter((doc) => doc.generalInfo.reportId);
// Copies with the same reportId mean the backend's dedupe isn't deployed.
const sameIdCopies =
  withId.length - new Set(withId.map((doc) => doc.generalInfo.reportId)).size;

console.log('\n# Delivery');
console.log(
  `  duplicates: ${
    app.length - appSessions.length
  } extra copies; late (> 24 h): ${late.length}, > 7 days: ${
    late.filter(
      (doc) =>
        new Date(doc.createdAt) - new Date(session(doc).lastSeenAt) >
        7 * 86_400_000,
    ).length
  }; with reportId: ${withId.length}/${
    app.length
  }, stored twice despite one: ${sameIdCopies}`,
);
console.log(
  `  app bundles (the bundle that queued the report): ${show(
    count(app, (doc) => doc.userDetails?.appBundle),
    6,
  )}`,
);

// ------------------------------------------------------------ iOS

const ios = appSessions.filter((doc) =>
  doc.message.includes('web content process ended'),
);
const switches = ios.filter(
  (doc) => session(doc).bundle !== doc.userDetails?.appBundle,
);
const sameBundle = ios.filter((doc) => !switches.includes(doc));
const mac = sameBundle.filter(
  (doc) => doc.userDetails?.platform === 'MacIntel',
);
const phones = sameBundle.filter((doc) => !mac.includes(doc));
const stageEntry = phones.filter((doc) => {
  const since = sinceStage(doc);

  return seconds(doc) > 6 && since !== null && since <= 12;
});
const launch = phones.filter(
  (doc) => seconds(doc) <= 6 && session(doc).context?.stage,
);

console.log('\n# iOS web content process ended (sessions)');
console.log(
  `  ${ios.length}: switch noise ${switches.length}, Mac ${mac.length}, iPhone/iPad ${phones.length}`,
);
console.log(
  `  iPhone: died ≤ 12 s after a stage started ${stageEntry.length} (${show(
    count(stageEntry, (doc) =>
      lastStageCrumb(doc)[1]
        .replace(/ \(.*$/, '')
        .replace('stage:', ''),
    ),
  )}), launch deaths with a stage on ${launch.length}`,
);
console.log(
  `  iPhone themes: ${show(
    count(phones, (doc) => session(doc).context?.theme),
  )}`,
);

// ------------------------------------------------------------ Android

const android = appSessions.filter((doc) => /; wv\)/.test(ua(doc)));
const webview = (doc) => ua(doc).match(/Chrome\/(\d+)/)?.[1];
const killed = android.filter((doc) => doc.message.includes('was killed'));
const crashed = android.filter((doc) =>
  doc.message.includes('renderer crashed'),
);
const ended = android.filter((doc) => doc.message.includes('app ended'));
const endedCluster = (doc) => {
  const trail = crumbs(doc);
  const lastLabel = trail.at(-1)?.[1] ?? '';

  if (session(doc).context?.editor || lastLabel.startsWith('export:')) {
    return 'editor/export';
  }
  if (seconds(doc) <= 6) return 'launch ≤ 6 s';
  if (trail.slice(-3).some(([, label]) => label === 'hidden')) {
    return 'right after a resume';
  }

  return 'in use';
};

console.log('\n# Android (sessions)');
console.log(
  `  renderer crashed ${crashed.length} (WebView ${show(
    count(crashed, webview),
    4,
  )}); killed ${killed.length} (${show(
    count(killed, (doc) => session(doc).state),
  )})`,
);
console.log(
  `  app ended ${ended.length}: ${show(
    count(ended, endedCluster),
  )}; repeat devices ${show(
    count(ended, device).filter(([, n]) => n > 1),
    5,
  )}`,
);
console.log(
  `  WebView versions in all Android reports: ${show(
    count(android, webview),
    5,
  )}`,
);

// ------------------------------------------------------------ crumbs

const withCrumb = (prefix) =>
  appSessions.filter((doc) =>
    crumbs(doc).some(([, label]) => label.startsWith(prefix)),
  );
const lastBoardCrumb = (doc) =>
  [...crumbs(doc)]
    .reverse()
    .find(([, label]) => /^(board|douze):/.test(label))?.[1]
    // Merged repeats (`… ×12 in 48s`) count as the same crumb.
    .replace(/ ×\d+ in \d+s$/, '')
    .split(' ')[0] ?? 'none';

console.log('\n# Crumbs to watch (sessions)');
// The crumbs keep only the last 30, so a long session loses its `safe:`
// crumbs: the context's `load.settings.safe` says the mode too.
console.log(
  `  safe relaunch (sessions that crashed again): ${show(
    count(
      appSessions.filter(
        (doc) =>
          (session(doc).context?.load?.settings?.safe ?? 'off') !== 'off' ||
          crumbs(doc).some(([, label]) => label.startsWith('safe:')),
      ),
      (doc) => session(doc).context?.load?.settings?.safe ?? 'crumb only',
    ),
  )}`,
);
console.log(
  `  iPhone stage-entry deaths, last board/douze crumb: ${show(
    count(stageEntry, lastBoardCrumb),
  )}`,
);
console.log(
  `  export cap raised: ${withCrumb('export:cap').length}; died at an export: ${
    appSessions.filter((doc) => endedCluster(doc) === 'editor/export').length
  }`,
);

// ------------------------------------------------------------ website

const web = all.filter((doc) => !isApp(doc));

console.log(
  '\n# Other reports (website crash page, notes); first frame for resolve-stack.mjs',
);
for (const doc of web.slice(-40)) {
  const frame = doc.stack
    ?.split('\n')
    .find((line) => /https?:\/\/\S+\.js/.test(line))
    ?.match(/(https?:\/\/\S+?\.js)(?:\?\S*?)?:(\d+:\d+)/);
  const component = doc.componentStack
    ?.split('\n')
    .find((line) => /\.js/.test(line))
    ?.match(/(https?:\/\/\S+?\.js)(?:\?\S*?)?:(\d+:\d+)/);
  const trail = doc.generalInfo?.recentStoreUpdates;

  console.log(
    `  ${doc.createdAt.slice(5, 16)} ${doc.message.slice(0, 70)} | ${
      ua(doc).match(
        /(Chrome|Firefox|Version|Edg|HeadlessChrome|Odin)\/[\d.]+/,
      )?.[0] ?? ''
    } ${device(doc)} ${doc.userDetails?.appBundle ?? 'web'}${
      frame ? `\n      stack ${frame[1]} ${frame[2]}` : ''
    }${component ? `\n      component ${component[1]} ${component[2]}` : ''}${
      trail
        ? `\n      recentStoreUpdates ${trail.length}, last ${JSON.stringify(
            trail.at(-1),
          )}`
        : ''
    }`,
  );
}
