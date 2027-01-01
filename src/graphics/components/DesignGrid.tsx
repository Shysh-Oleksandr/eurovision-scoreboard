'use client';
import { MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Design } from '../model/design';

import DesignThumb from './DesignThumb';
import { galleryRowHeight, justifyRows, TileSize } from './justifyRows';

import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';

// The profile feeds show these outside the Graphics modal, so the gfx-*
// styles must come with them, not only with the modal's chunk.
import '@/graphics/editor/editor.css';

/** Mirrors `.gfx-tiles`' column-gap. */
const GAP = 12;
/** Past these a picture is letterboxed (a 1500 × 200 banner). */
const MIN_RATIO = 0.5;
const MAX_RATIO = 3.2;

const clampRatio = (ratio: number) =>
  Number.isFinite(ratio) && ratio > 0
    ? Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio))
    : 1;

export type TilePicture =
  /** The published picture. */
  | { kind: 'image'; src: string }
  /** A draft, drawn. */
  | { kind: 'design'; design: Design }
  /** A draft that can't be opened. */
  | { kind: 'broken'; text: string };

export interface DesignTileItem {
  id: string;
  name: string;
  picture: TilePicture;
  /** Width ÷ height; content-sized designs correct it once measured. */
  ratio: number;
  /** Under the name: the creator, or your own design's facts. */
  line?: React.ReactNode;
  onOpen?: () => void;
  menu?: AnchoredMenuEntry[];
}

const TileMenu: React.FC<{ name: string; items: AnchoredMenuEntry[] }> = ({
  name,
  items,
}) => {
  const t = useTranslations('graphics.gallery');
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className="gfx-tile-more"
        aria-label={t('moreFor', { name })}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal className="size-[18px]" aria-hidden="true" />
      </button>
      <AnchoredMenu
        open={open}
        anchor={anchorRef.current}
        onClose={() => setOpen(false)}
        items={items}
        placement="bottom-end"
      />
    </>
  );
};

const DesignTile: React.FC<{
  item: DesignTileItem;
  size: TileSize;
  onRatio: (id: string, ratio: number) => void;
}> = ({ item, size, onRatio }) => {
  const { id, name, picture, line, onOpen, menu } = item;
  const handleRatio = useCallback(
    (ratio: number) => onRatio(id, ratio),
    [id, onRatio],
  );
  const body = (
    <>
      <span className="gfx-tile-pic">
        {picture.kind === 'image' ? (
          <img src={picture.src} alt="" loading="lazy" decoding="async" />
        ) : picture.kind === 'design' ? (
          <DesignThumb
            design={picture.design}
            width={size.width}
            height={size.height}
            onRatio={handleRatio}
          />
        ) : (
          <span className="gfx-tile-broken">{picture.text}</span>
        )}
      </span>
      <span className="gfx-tile-words">
        <span className="gfx-tile-name">{name}</span>
        {line && <span className="gfx-tile-line">{line}</span>}
      </span>
    </>
  );

  return (
    <li
      className="gfx-tile"
      style={
        {
          width: size.width,
          '--pic-h': `${size.height}px`,
        } as React.CSSProperties
      }
      data-menu={menu ? '' : undefined}
    >
      {onOpen ? (
        <button type="button" className="gfx-tile-open" onClick={onOpen}>
          {body}
        </button>
      ) : (
        <div className="gfx-tile-open">{body}</div>
      )}
      {menu && <TileMenu name={name} items={menu} />}
    </li>
  );
};

/**
 * Designs as pictures: each whole and in its own shape, in rows of one
 * height (`justifyRows`), its name and one line under it. The picture opens
 * the design; everything else about it is on the design's page.
 */
const DesignGrid: React.FC<{ items: DesignTileItem[]; label?: string }> = ({
  items,
  label,
}) => {
  const ref = useRef<HTMLUListElement>(null);
  const [width, setWidth] = useState(0);
  const [measured, setMeasured] = useState<Record<string, number>>({});

  useLayoutEffect(() => {
    const el = ref.current;

    if (!el) return undefined;
    // Hidden places (another tab) measure 0: keep the last layout.
    const measure = () => {
      const next = Math.floor(el.clientWidth);

      if (next > 0) setWidth(next);
    };
    const observer = new ResizeObserver(measure);

    measure();
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  const onRatio = useCallback((id: string, ratio: number) => {
    setMeasured((prev) =>
      Math.abs((prev[id] ?? 0) - ratio) < 0.01
        ? prev
        : { ...prev, [id]: ratio },
    );
  }, []);

  const sizes = useMemo(
    () =>
      justifyRows(
        items.map((item) => clampRatio(measured[item.id] ?? item.ratio)),
        { width, gap: GAP, rowHeight: galleryRowHeight(width) },
      ),
    [items, measured, width],
  );

  return (
    <ul ref={ref} className="gfx-tiles" aria-label={label}>
      {sizes.length === items.length &&
        items.map((item, i) => (
          <DesignTile
            key={item.id}
            item={item}
            size={sizes[i]}
            onRatio={onRatio}
          />
        ))}
    </ul>
  );
};

export default DesignGrid;
