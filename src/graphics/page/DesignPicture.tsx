'use client';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { Design } from '../model/design';
import { DesignStage } from '../render/DesignStage';

interface Size {
  width: number;
  height: number;
}

interface Props {
  design: Design;
  /** The node an export snapshots. */
  nodeRef: React.MutableRefObject<HTMLDivElement | null>;
  onMeasured: (size: Size) => void;
  onColors?: React.ComponentProps<typeof DesignStage>['onColors'];
  /**
   * `stage`: in a box of its own (desktop); `band`: across the screen, up to
   * half of its height, and staying above the form (phones).
   */
  frame: 'stage' | 'band';
  /** What lies over the picture, beside the exported node. */
  layer?: (zoom: number) => React.ReactNode;
  /** `band`: what scrolls under it. */
  scroller?: HTMLElement | null;
  /** `band`: the keyboard is open. */
  typing?: boolean;
  /** What's under it matters more: the list, or the finished pictures. */
  isSmall?: boolean;
}

const STAGE = { x: 16, y: 36, max: 504, small: 270 };
/** How low the picture gets over the form, and with the keyboard open. */
const SMALL = 230;
const SMALLEST = 150;
/** A phone on its side: the picture scrolls away with the page. */
const LOW_WINDOW = 480;

/** The design as it will be exported, as large as its place allows. */
const DesignPicture: React.FC<Props> = ({
  design,
  nodeRef,
  onMeasured,
  onColors,
  frame,
  layer,
  scroller,
  typing = false,
  isSmall = false,
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const scaledRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<Size | null>(null);
  const [isTall, setIsTall] = useState(false);
  const [measured, setMeasured] = useState<Size | null>(null);
  const { autoSize } = design.canvas;
  const w = autoSize && measured ? measured.width : design.canvas.width;
  const h = autoSize && measured ? measured.height : design.canvas.height;

  useEffect(() => {
    const el = boxRef.current;

    if (!el) return undefined;
    // Android's keyboard makes the window shorter: the picture's own height
    // stays what it was, or everything under it would jump.
    let tallest = { width: 0, height: 0 };
    const read = () => {
      const { innerWidth, innerHeight } = window;

      if (innerWidth !== tallest.width || innerHeight > tallest.height) {
        tallest = { width: innerWidth, height: innerHeight };
      }
      setIsTall(tallest.height >= LOW_WINDOW);
      const width = el.clientWidth - (frame === 'stage' ? STAGE.x : 0);
      const height =
        frame === 'band'
          ? Math.min(Math.round(tallest.height / 2), isSmall ? SMALL : Infinity)
          : Math.max(
              220,
              Math.min(isSmall ? STAGE.small : STAGE.max, innerHeight - 330),
            );

      setRoom((prev) =>
        prev?.width === width && prev.height === height
          ? prev
          : { width, height },
      );
    };
    const observer = new ResizeObserver(read);

    observer.observe(el);
    window.addEventListener('resize', read);
    read();

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', read);
    };
  }, [frame, isSmall]);

  const handleMeasured = useCallback(
    (size: Size) => {
      setMeasured((prev) =>
        prev && prev.width === size.width && prev.height === size.height
          ? prev
          : size,
      );
      onMeasured(size);
    },
    [onMeasured],
  );
  const zoom = room ? Math.min(room.width / w, room.height / h, 1) : 0.3;
  const height = h * zoom + (frame === 'stage' ? STAGE.y : 0);
  const stays = frame === 'band' && isTall;
  const low = stays ? Math.min(height, typing ? SMALLEST : SMALL) : height;

  // Scrolling makes the picture smaller by scaling what's laid out once. Its
  // place in the page never changes, so nothing jumps: the band sticks with
  // only its lower part in view, and the picture is scaled into that.
  useLayoutEffect(() => {
    const scaled = scaledRef.current;

    if (frame !== 'band' || !scroller || !scaled) return undefined;
    scroller.style.setProperty('--gfx-pic-h', stays ? `${low}px` : '0px');
    const update = () => {
      const gone = stays
        ? Math.max(0, Math.min(scroller.scrollTop, height - low))
        : 0;
      const scale = (height - gone) / height;

      scaled.style.transform = scale === 1 ? '' : `scale(${scale})`;
      scaled.style.setProperty('--gfx-shrink', String(scale));
    };

    update();
    scroller.addEventListener('scroll', update, { passive: true });

    return () => scroller.removeEventListener('scroll', update);
  }, [frame, scroller, stays, height, low]);

  const stage = (
    <DesignStage
      design={design}
      zoom={zoom}
      nodeRef={nodeRef}
      onMeasured={autoSize ? handleMeasured : undefined}
      onColors={onColors}
      overlay={layer?.(zoom)}
    />
  );

  return frame === 'stage' ? (
    <div ref={boxRef} className="gfx-pic gfx-pic--stage" style={{ height }}>
      {stage}
    </div>
  ) : (
    <div
      ref={boxRef}
      className={stays ? 'gfx-band is-staying' : 'gfx-band'}
      style={{ height, top: low - height }}
    >
      <div className="gfx-band-pin">
        <div ref={scaledRef} className="gfx-band-pic" style={{ height }}>
          {stage}
        </div>
      </div>
    </div>
  );
};

export default DesignPicture;
