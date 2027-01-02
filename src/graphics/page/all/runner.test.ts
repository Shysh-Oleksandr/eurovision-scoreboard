import { describe, expect, it, vi } from 'vitest';

import { MadePicture, PictureError, PictureRunner } from './runner';

const picture = (code: string): Omit<MadePicture, 'key'> => ({
  blob: new Blob([code]),
  thumb: `thumb:${code}`,
  width: 2,
  height: 1,
  crc: 0,
});
/** A runner whose pictures are finished by hand. */
const byHand = () => {
  const order: string[] = [];
  const open = new Map<
    string,
    { done: () => void; fail: (err: Error) => void }
  >();
  let show: () => void = () => {};
  let hidden: Promise<void> | null = null;
  const runner = new PictureRunner({
    make: (code) => {
      order.push(code);

      return new Promise((resolve, reject) => {
        open.set(code, { done: () => resolve(picture(code)), fail: reject });
      });
    },
    keyOf: (code) => `key:${code}`,
    untilVisible: () => hidden ?? Promise.resolve(),
  });
  const settle = () => new Promise((r) => setTimeout(r));

  return {
    runner,
    order,
    settle,
    finish: async (code: string) => {
      open.get(code)!.done();
      await settle();
    },
    fail: async (code: string, err: Error) => {
      open.get(code)!.fail(err);
      await settle();
    },
    hide: () => {
      hidden = new Promise((r) => {
        show = r;
      });
    },
    show: async () => {
      hidden = null;
      show();
      await settle();
    },
  };
};
const madeOf = (runner: PictureRunner) => [...runner.getState().made.keys()];

describe('PictureRunner', () => {
  it('one at a time, in order', async () => {
    const t = byHand();
    const run = t.runner.run(['A', 'B', 'C']);

    await t.settle();
    expect(t.order).toEqual(['A']);
    expect(t.runner.getState()).toMatchObject({
      status: 'running',
      current: 'A',
    });
    await t.finish('A');
    expect(t.order).toEqual(['A', 'B']);
    await t.finish('B');
    await t.finish('C');
    await run;
    expect(madeOf(t.runner)).toEqual(['A', 'B', 'C']);
    expect(t.runner.getState()).toMatchObject({
      status: 'idle',
      current: null,
      wasStopped: false,
    });
  });

  it('stops after the one being made, and goes on with the others', async () => {
    const t = byHand();
    const run = t.runner.run(['A', 'B', 'C']);

    await t.settle();
    t.runner.stop();
    expect(t.runner.getState().status).toBe('stopping');
    await t.finish('A');
    await run;
    expect(madeOf(t.runner)).toEqual(['A']);
    expect(t.runner.getState().wasStopped).toBe(true);
    const rest = t.runner.run(['B', 'C']);

    await t.settle();
    await t.finish('B');
    await t.finish('C');
    await rest;
    expect(madeOf(t.runner)).toEqual(['A', 'B', 'C']);
    expect(t.runner.getState().wasStopped).toBe(false);
  });

  it('stopped during the last one isn’t stopped', async () => {
    const t = byHand();
    const run = t.runner.run(['A']);

    await t.settle();
    t.runner.stop();
    await t.finish('A');
    await run;
    expect(t.runner.getState().wasStopped).toBe(false);
  });

  it('one that fails is marked, and the others go on', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const t = byHand();
    const run = t.runner.run(['A', 'B', 'C']);

    await t.settle();
    await t.fail('A', new PictureError('flag'));
    await t.fail('B', new Error('no canvas'));
    await t.finish('C');
    await run;
    expect([...t.runner.getState().failed]).toEqual([
      ['A', { reason: 'flag', key: 'key:A' }],
      ['B', { reason: 'other', key: 'key:B' }],
    ]);
    const again = t.runner.run(['A']);

    await t.settle();
    expect([...t.runner.getState().failed.keys()]).toEqual(['B']);
    await t.finish('A');
    await again;
    expect(madeOf(t.runner)).toEqual(['C', 'A']);
    log.mockRestore();
  });

  it('waits while the page is out of sight', async () => {
    const t = byHand();

    t.hide();
    const run = t.runner.run(['A', 'B']);

    await t.settle();
    expect(t.order).toEqual([]);
    await t.show();
    expect(t.order).toEqual(['A']);
    t.hide();
    await t.finish('A');
    expect(t.order).toEqual(['A']);
    // Stopped meanwhile: nothing new begins when it's back.
    t.runner.stop();
    await t.show();
    await run;
    expect(t.order).toEqual(['A']);
  });

  it('only one run, and a picture made again replaces the last', async () => {
    const t = byHand();
    const run = t.runner.run(['A']);

    await t.settle();
    await t.runner.run(['B']);
    await t.finish('A');
    await run;
    expect(t.order).toEqual(['A']);
    const again = t.runner.run(['A']);

    await t.settle();
    await t.finish('A');
    await again;
    expect(madeOf(t.runner)).toEqual(['A']);
  });

  it('drops what comes after the page has closed', async () => {
    const t = byHand();
    const heard = vi.fn();

    t.runner.subscribe(heard);
    void t.runner.run(['A', 'B']);
    await t.settle();
    await t.finish('A');
    heard.mockClear();
    t.runner.leave();
    await t.finish('B');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(t.runner.getState().made.size).toBe(0);
    // Another design in its place starts from nothing.
    t.runner.enter();
    const next = t.runner.run(['C']);

    await t.settle();
    await t.finish('C');
    await next;
    expect(madeOf(t.runner)).toEqual(['C']);
  });
});
