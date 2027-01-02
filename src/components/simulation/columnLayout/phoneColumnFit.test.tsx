import React, { useLayoutEffect, useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, render } from '@testing-library/react';

import { usePhoneColumnFit } from './BoardStage';

vi.mock('@/api/client', () => ({ api: { post: () => Promise.resolve() } }));

/** What the fit answered last. */
let last: ReturnType<typeof usePhoneColumnFit>;

/**
 * The sheet under the board takes a line more while the board isn't settled,
 * so every fit changes the space the next one gets: it never comes to rest.
 */
const Restless = ({ restarts = Infinity }: { restarts?: number }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [reserve, setReserve] = useState(0);
  const fit = usePhoneColumnFit(ref, true, 'GF|26', reserve);

  const left = useRef(restarts);

  last = fit;

  useLayoutEffect(() => {
    if (left.current <= 0) return;
    left.current -= 1;
    setReserve(fit.settled ? 0 : 80);
  }, [fit.settled]);

  return <div ref={ref} />;
};

let frames: FrameRequestCallback[] = [];

const nextFrame = () =>
  act(() => {
    frames.splice(0).forEach((callback) => callback(0));
  });

beforeEach(() => {
  frames = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    frames.push(callback),
  );
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('usePhoneColumnFit', () => {
  it('settles in the frame it started in', () => {
    render(<Restless restarts={0} />);

    expect(last.settled).toBe(true);
  });

  it('goes on in the next frames when it was put off', () => {
    render(<Restless restarts={6} />);

    expect(last.settled).toBe(false);
    for (let i = 0; i < 4; i += 1) nextFrame();
    expect(last.settled).toBe(true);
  });

  it('comes to rest after a loop that ends', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<Restless restarts={11} />);

    for (let i = 0; i < 4; i += 1) nextFrame();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    for (let i = 0; i < 4; i += 1) nextFrame();
    expect(last.settled).toBe(true);
    vi.useRealTimers();
  });

  // React error #185: the app lands on the crash page (ticket 01).
  it("doesn't crash the app when every fit restarts the next", () => {
    expect(() => render(<Restless />)).not.toThrow();
    for (let i = 0; i < 20; i += 1) expect(nextFrame).not.toThrow();
  });
});
