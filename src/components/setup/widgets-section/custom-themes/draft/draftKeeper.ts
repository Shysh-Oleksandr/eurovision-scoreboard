import {
  deleteDeviceDraft,
  toDeviceDraft,
  writeDeviceDraft,
} from './deviceDraft';
import { isDirty } from './model';
import type { ThemeDraftStore } from './store';

/** After the last change. */
const REST_MS = 1000;

/**
 * Writes an open editor's draft to the device as it changes, and takes it
 * away once nothing differs from the saved theme. One thing at a time, so a
 * write under way never brings back a draft that was just deleted.
 */
export const createDraftKeeper = (
  store: ThemeDraftStore,
  userId: string,
  subject: string,
) => {
  let current = subject;
  let isStopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<boolean> = Promise.resolve(true);

  const enqueue = (action: () => Promise<boolean>) => {
    queue = queue.then(action).catch(() => false);

    return queue;
  };

  /** Writes now; false when the device didn't take it. */
  const flush = (): Promise<boolean> => {
    clearTimeout(timer);
    timer = undefined;
    if (isStopped) return queue;

    const { draft, start } = store.getState();
    const at = current;

    return enqueue(async () => {
      if (isDirty(draft, start)) {
        return writeDeviceDraft(await toDeviceDraft(userId, at, draft, start));
      }
      await deleteDeviceDraft(userId, at);

      return true;
    });
  };

  const unsubscribe = store.subscribe(() => {
    if (isStopped) return;
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), REST_MS);
  });

  const flushIfDue = () => {
    if (timer !== undefined) void flush();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flushIfDue();
  };

  // The apps can be closed in the background without another word.
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', flushIfDue);

  return {
    flush,
    /** The draft belongs to another theme now: the one a save just made. */
    moveTo: (next: string) => {
      if (next === current || isStopped) return;

      const from = current;

      current = next;
      void enqueue(async () => {
        await deleteDeviceDraft(userId, from);

        return true;
      });
      void flush();
    },
    /** Saved or discarded: no draft, and none any more. */
    discard: () => {
      const at = current;

      clearTimeout(timer);
      isStopped = true;

      return enqueue(async () => {
        await deleteDeviceDraft(userId, at);

        return true;
      });
    },
    /** The editor is gone; what wasn't written yet still is. */
    close: () => {
      flushIfDue();
      isStopped = true;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushIfDue);
    },
  };
};

export type DraftKeeper = ReturnType<typeof createDraftKeeper>;
