// Play vitals (Android): daily crash and ANR rates for the last N days.
// Usage: node vitals.mjs [days=14]
// Key: PLAY_REPORTING_KEY, or ~/keys/douzepoints-play-fastlane.json.
import os from 'os';
import path from 'path';

import { backendRequire } from './lib.mjs';

const days = Number(process.argv[2] ?? 14);
const { GoogleAuth } = backendRequire('google-auth-library');
const auth = new GoogleAuth({
  keyFile:
    process.env.PLAY_REPORTING_KEY ??
    path.join(os.homedir(), 'keys/douzepoints-play-fastlane.json'),
  scopes: ['https://www.googleapis.com/auth/playdeveloperreporting'],
});
const client = await auth.getClient();
const base =
  'https://playdeveloperreporting.googleapis.com/v1beta1/apps/app.douzepoints/';

// Play's data lags by a day or two: end two days ago.
const day = (offset) => {
  const d = new Date(Date.now() - offset * 86_400_000);

  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    timeZone: { id: 'America/Los_Angeles' },
  };
};

for (const [set, rate, perceived] of [
  ['crashRateMetricSet', 'crashRate', 'userPerceivedCrashRate'],
  ['anrRateMetricSet', 'anrRate', 'userPerceivedAnrRate'],
]) {
  try {
    const { data } = await client.request({
      url: `${base}${set}:query`,
      method: 'POST',
      data: {
        timelineSpec: {
          aggregationPeriod: 'DAILY',
          startTime: day(days + 2),
          endTime: day(2),
        },
        metrics: [rate, perceived, 'distinctUsers'],
      },
    });

    console.log(`${set} (bad behaviour threshold: crash 1.09%, ANR 0.47%)`);
    for (const row of data.rows ?? []) {
      const value = (name) =>
        Number(row.metrics.find((m) => m.metric === name)?.decimalValue?.value);
      const pct = (name) => `${(value(name) * 100).toFixed(2)}%`;

      console.log(
        `  ${row.startTime.month}-${row.startTime.day}  ${rate} ${pct(
          rate,
        )}  perceived ${pct(perceived)}  users ${value('distinctUsers')}`,
      );
    }
  } catch (error) {
    console.log(`${set}: ${error.message}`);
  }
}
