import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

/** The pace of `useThrottledEdit`, which the theme editor's preview is tuned to. */
const PROPAGATE_MS = 40;
/** This long after the last arrow key, the keyboard change counts as finished. */
const SETTLE_MS = 500;

/**
 * `useThrottledEdit` with an end: `value` follows every move at once, the
 * parent hears of it every 40 ms, and `end` hands over the last one before
 * it says the change is finished (the editor's undo step).
 */
export function useEditedValue(
  value: string | undefined,
  onChange: (value: string) => void,
  onChangeEnd?: () => void,
) {
  const [live, setLive] = useState(value);
  const callbacks = useRef({ onChange, onChangeEnd });
  const edit = useRef({
    pending: null as string | null,
    throttle: 0,
    settle: 0,
    isOpen: false,
  });

  useLayoutEffect(() => {
    callbacks.current = { onChange, onChangeEnd };
  });

  // Undo, another field: taken over unless a change of ours is on its way.
  useLayoutEffect(() => {
    if (edit.current.pending === null && !edit.current.throttle) setLive(value);
  }, [value]);

  const flush = useCallback(() => {
    const { pending } = edit.current;

    edit.current.pending = null;
    if (pending !== null) callbacks.current.onChange(pending);

    return pending !== null;
  }, []);

  const change = useCallback(
    (next: string) => {
      setLive(next);
      edit.current.isOpen = true;
      edit.current.pending = next;
      if (edit.current.throttle) return;

      const tick = () => {
        edit.current.throttle = flush()
          ? window.setTimeout(tick, PROPAGATE_MS)
          : 0;
      };

      tick();
    },
    [flush],
  );

  const end = useCallback(() => {
    clearTimeout(edit.current.throttle);
    clearTimeout(edit.current.settle);
    edit.current.throttle = 0;
    edit.current.settle = 0;
    flush();
    if (!edit.current.isOpen) return;

    edit.current.isOpen = false;
    callbacks.current.onChangeEnd?.();
  }, [flush]);

  /** The end of a change made in steps: when no other follows. */
  const settle = useCallback(() => {
    clearTimeout(edit.current.settle);
    edit.current.settle = window.setTimeout(end, SETTLE_MS);
  }, [end]);

  // Closed mid-change: nothing is lost.
  useEffect(() => end, [end]);

  return { live, change, end, settle };
}
