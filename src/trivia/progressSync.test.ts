import { describe, expect, it } from 'vitest';

import { DailyProgress, mergeProgress } from './daily/progress';
import { serialized, syncTriviaProgress } from './progressSync';

/** The account, which replaces its copy as a whole like the backend. */
const account = (initial?: DailyProgress) => {
  let stored = initial;
  let saves = 0;

  return {
    get: () => stored,
    get saves() {
      return saves;
    },
    fetchRemote: async () => stored,
    save: async (value: DailyProgress) => {
      saves += 1;
      stored = JSON.parse(JSON.stringify(value));
    },
  };
};

/** A device: its own copy, synced with the account. */
const device = (server: ReturnType<typeof account>, initial: DailyProgress) => {
  let local = initial;

  return {
    get local() {
      return local;
    },
    play: (id: string, points: number) => {
      local = { ...local, road: { ...local.road, [id]: points } };
    },
    sync: () =>
      syncTriviaProgress({
        fetchRemote: server.fetchRemote,
        save: server.save,
        getLocal: () => local,
        mergeRemote: (remote) => {
          local = mergeProgress(local, remote);
        },
      }),
  };
};

describe('syncing the trivia progress', () => {
  it('shows each device what the other played, losing nothing', async () => {
    const server = account();
    const desktop = device(server, { results: {} });
    const phone = device(server, { results: {} });

    await desktop.sync();
    await phone.sync();

    desktop.play('2019-NL', 12);
    await desktop.sync();
    phone.play('2018-IL', 10);
    // The phone never pulled since the desktop played: it reads first.
    await phone.sync();
    expect(server.get()?.road).toEqual({ '2019-NL': 12, '2018-IL': 10 });

    desktop.play('2017-PT', 8);
    await desktop.sync();
    await phone.sync();

    const all = { '2019-NL': 12, '2018-IL': 10, '2017-PT': 8 };

    expect(desktop.local.road).toEqual(all);
    expect(phone.local.road).toEqual(all);
    expect(server.get()?.road).toEqual(all);
  });

  it('puts back what another device wiped from the account', async () => {
    const server = account({ results: {}, road: { '2019-NL': 12 } });
    const phone = device(server, { results: {} });

    await phone.sync();
    // A broken copy replaced the account's (an old bundle elsewhere).
    await server.save({ results: { '1:easy': 8 } });
    await phone.sync();

    expect(server.get()).toEqual({
      results: { '1:easy': 8 },
      road: { '2019-NL': 12 },
    });
  });

  it('writes only when the account is missing something', async () => {
    const server = account();
    const phone = device(server, { results: {} });

    await phone.sync();
    expect(server.saves).toBe(0);

    phone.play('2019-NL', 12);
    await phone.sync();
    await phone.sync();
    expect(server.saves).toBe(1);
  });

  it('ignores an account copy that is not progress', async () => {
    const server = account('nonsense' as unknown as DailyProgress);
    const phone = device(server, { results: {}, road: { '2019-NL': 5 } });

    await phone.sync();
    expect(server.get()).toEqual({ results: {}, road: { '2019-NL': 5 } });
  });
});

describe('one sync at a time', () => {
  it('runs one more round for the calls made while it ran', async () => {
    let runs = 0;
    let release: () => void = () => undefined;
    const run = serialized(async () => {
      runs += 1;
      if (runs === 1) {
        await new Promise<void>((resolve) => {
          release = resolve;
        });
      }
    });

    const first = run();

    void run();
    void run();
    release();
    await first;
    expect(runs).toBe(2);
  });
});
