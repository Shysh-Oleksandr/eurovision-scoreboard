'use client';
import React, {
  RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

/** An element of the picture that has a field. */
export interface PictureTarget {
  elementId: string;
  /** The field it belongs to (`data-field` in the form). */
  field: string;
  /** What a screen reader calls it. */
  label: string;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where to press, and what to outline (a text's words), in design px. */
interface Place {
  box: Rect;
  outline: Rect;
}

interface Props {
  nodeRef: RefObject<HTMLElement | null>;
  zoom: number;
  targets: readonly PictureTarget[];
  /** The field in focus. */
  focused: string | null;
  onPress: (field: string) => void;
}

const same = (a: Rect, b: Rect) =>
  Math.abs(a.x - b.x) < 0.5 &&
  Math.abs(a.y - b.y) < 0.5 &&
  Math.abs(a.w - b.w) < 0.5 &&
  Math.abs(a.h - b.h) < 0.5;

/** Reads the places from the picture, whatever scales it at the moment. */
function readPlaces(
  node: HTMLElement,
  targets: readonly PictureTarget[],
): Map<string, Place> {
  const frame = node.getBoundingClientRect();
  const scale = frame.width / (node.offsetWidth || 1) || 1;
  const rectOf = (el: Element | Range): Rect => {
    const r = el.getBoundingClientRect();

    return {
      x: (r.left - frame.left) / scale,
      y: (r.top - frame.top) / scale,
      w: r.width / scale,
      h: r.height / scale,
    };
  };
  // A text that always fits is a block as wide as its box.
  const around = (words: Element) => {
    const range = document.createRange();

    range.selectNodeContents(words);

    return range;
  };
  const places = new Map<string, Place>();

  targets.forEach(({ elementId }) => {
    const el = node.querySelector(
      `[data-element-id="${CSS.escape(elementId)}"]`,
    );

    if (!el) return;
    const box = rectOf(el);
    const words = el.querySelector(':scope > div > span');

    if (box.w && box.h) {
      places.set(elementId, {
        box,
        outline: words ? rectOf(around(words)) : box,
      });
    }
  });

  return places;
}

/**
 * The layer over a design's picture: press a text, flag or photo to get to
 * its field, and see which one the field in focus is. It lies beside the node
 * an export takes, so none of it is ever in the picture. Only what has a field
 * is here; with overlapping elements the top one gets the press.
 *
 * One stop for Tab, the arrows go through them and Enter goes to the field.
 */
const PictureTargets: React.FC<Props> = ({
  nodeRef,
  zoom,
  targets,
  focused,
  onPress,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [places, setPlaces] = useState<Map<string, Place>>(new Map());
  const [stop, setStop] = useState(0);

  const read = useCallback(() => {
    const node = nodeRef.current;

    if (!node) return;
    const next = readPlaces(node, targets);

    setPlaces((prev) =>
      prev.size === next.size &&
      [...next].every(([id, p]) => {
        const old = prev.get(id);

        return old && same(old.box, p.box) && same(old.outline, p.outline);
      })
        ? prev
        : next,
    );
  }, [nodeRef, targets]);

  useLayoutEffect(read, [read, zoom]);

  // Texts being typed, fitted or loaded in their font move their words.
  useEffect(() => {
    const node = nodeRef.current;

    if (!node) return undefined;
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    const changes = new MutationObserver(later);

    changes.observe(node, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['style', 'src'],
    });
    document.fonts?.addEventListener('loadingdone', later);

    return () => {
      cancelAnimationFrame(frame);
      changes.disconnect();
      document.fonts?.removeEventListener('loadingdone', later);
    };
  }, [nodeRef, read]);

  const shown = useMemo(
    () => targets.filter((t) => places.has(t.elementId)),
    [targets, places],
  );
  const current = Math.min(stop, shown.length - 1);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      e.key
    ];

    if (!step) return;
    e.preventDefault();
    const next = (current + step + shown.length) % shown.length;

    setStop(next);
    rootRef.current
      ?.querySelectorAll<HTMLElement>('button')
      [next]?.focus({ preventScroll: true });
  };

  return (
    <div
      ref={rootRef}
      className="gfx-targets"
      style={{ '--gfx-zoom': zoom } as React.CSSProperties}
      onKeyDown={onKeyDown}
    >
      {shown.map((target, i) => {
        const { box, outline } = places.get(target.elementId)!;

        return (
          <button
            key={target.elementId}
            type="button"
            tabIndex={i === current ? 0 : -1}
            aria-label={target.label}
            className={
              target.field === focused ? 'gfx-target is-on' : 'gfx-target'
            }
            style={{
              left: box.x * zoom,
              top: box.y * zoom,
              width: box.w * zoom,
              height: box.h * zoom,
            }}
            onClick={() => {
              setStop(i);
              onPress(target.field);
            }}
          >
            <span
              style={{
                left: (outline.x - box.x) * zoom,
                top: (outline.y - box.y) * zoom,
                width: outline.w * zoom,
                height: outline.h * zoom,
              }}
            />
          </button>
        );
      })}
    </div>
  );
};

export default PictureTargets;
