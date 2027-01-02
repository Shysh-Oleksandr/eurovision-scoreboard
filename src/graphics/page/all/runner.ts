/**
 * Makes pictures one after the other (docs/graphics-studio.md §16). It knows
 * nothing of React or the page: `make` draws one and gives it back, and what
 * changed is heard through `subscribe`.
 */

export interface MadePicture {
  blob: Blob;
  /** A small copy for the grid: the picture itself has eight megapixels. */
  thumb: string;
  width: number;
  height: number;
  /** CRC-32 of the file, for the zip. */
  crc: number;
  /** What it was made from: another one now means it's out of date. */
  key: string;
}

/** Why one couldn't be made. */
export type FailReason = 'photo' | 'flag' | 'picture' | 'other';

export class PictureError extends Error {
  constructor(public readonly reason: FailReason) {
    super(`picture-failed: ${reason}`);
  }
}

export interface RunnerState {
  /** `stopping`: the one being made is still finished. */
  status: 'idle' | 'running' | 'stopping';
  /** The last run was stopped before its end. */
  wasStopped: boolean;
  /** Being made now. */
  current: string | null;
  /** The last one that was finished. */
  latest: MadePicture | null;
  made: ReadonlyMap<string, MadePicture>;
  failed: ReadonlyMap<string, FailedPicture>;
}

/** One that couldn't be made, and from what. */
export interface FailedPicture {
  reason: FailReason;
  key: string;
}

export interface RunnerWork {
  /** What an entry's picture is made from, as one string. */
  keyOf: (code: string) => string;
  make: (code: string) => Promise<Omit<MadePicture, 'key'>>;
  /** Resolves once the page is in view: exports wait for its frames. */
  untilVisible: () => Promise<void>;
}

const IDLE: RunnerState = {
  status: 'idle',
  wasStopped: false,
  current: null,
  latest: null,
  made: new Map(),
  failed: new Map(),
};

export class PictureRunner {
  private state = IDLE;

  private readonly listeners = new Set<() => void>();

  private isGone = false;

  /** Counts up when the page goes: a run left behind knows it. */
  private visit = 0;

  constructor(private readonly work: RunnerWork) {}

  getState = (): RunnerState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);

    return () => void this.listeners.delete(listener);
  };

  private set(patch: Partial<RunnerState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  get isRunning(): boolean {
    return this.state.status !== 'idle';
  }

  /** Makes these in order; does nothing while it's at work. */
  async run(codes: readonly string[]): Promise<void> {
    if (this.isRunning || this.isGone || !codes.length) return;
    const { visit } = this;
    const isLeft = () => this.visit !== visit;
    const failed = new Map(this.state.failed);

    codes.forEach((code) => failed.delete(code));
    this.set({
      status: 'running',
      wasStopped: false,
      current: codes[0],
      latest: null,
      failed,
    });
    let left = codes.length;

    for (const code of codes) {
      // eslint-disable-next-line no-await-in-loop
      await this.work.untilVisible();
      if (isLeft()) return;
      if (this.state.status !== 'running') break;
      this.set({ current: code });
      // eslint-disable-next-line no-await-in-loop
      await this.makeOne(code, isLeft);
      left -= 1;
      if (isLeft()) return;
    }
    this.set({ status: 'idle', current: null, wasStopped: left > 0 });
  }

  private async makeOne(code: string, isLeft: () => boolean): Promise<void> {
    const key = this.work.keyOf(code);

    try {
      const picture = { ...(await this.work.make(code)), key };

      if (isLeft()) return;
      this.set({
        latest: picture,
        made: new Map(this.state.made).set(code, picture),
      });
    } catch (err) {
      if (isLeft()) return;
      console.error('Picture not made', code, err);
      this.set({
        failed: new Map(this.state.failed).set(code, {
          reason: err instanceof PictureError ? err.reason : 'other',
          key,
        }),
      });
    }
  }

  /** After the one being made. */
  stop(): void {
    if (this.state.status === 'running') this.set({ status: 'stopping' });
  }

  /** The page is there (again: React can take a page away and bring it back). */
  enter(): void {
    this.isGone = false;
  }

  /** The page closed, or shows another design. */
  leave(): void {
    this.isGone = true;
    this.visit += 1;
    this.set(IDLE);
  }
}
