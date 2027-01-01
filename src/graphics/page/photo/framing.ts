import { MAX_IMAGE_PIXELS } from '../../model/presets';

/**
 * How a photo sits in its place (docs/graphics-studio.md §7). Pure: the photo
 * window draws with it and the stored picture is cut with it, so they can't
 * differ. A place is measured in design px, a picture in its own.
 */

export interface PhotoPlace {
  w: number;
  h: number;
  mask: 'none' | 'heart' | 'circle';
  radius: number;
  /** `contain`: the whole picture may be shown, with room beside it. */
  fit?: 'cover' | 'contain';
}

export interface Size {
  w: number;
  h: number;
}

export interface Box extends Size {
  x: number;
  y: number;
}

export interface Framing {
  /** The point of the picture in the middle of the place, 0–1. */
  x: number;
  y: number;
  /** 1 is as far out as this place allows. */
  zoom: number;
}

export const START: Framing = { x: 0.5, y: 0.5, zoom: 1 };

/** Sharp at the 2× a design is exported at. */
const MAX_SCALE = 2;
/** A small picture can still be zoomed this far, a huge one no further. */
const ZOOM_AT_LEAST = 3;
const ZOOM_AT_MOST = 10;
/** Rounded sizes aren't another shape. */
const SAME_RATIO = 0.005;
/** A place this much larger needs more pixels. */
const MUCH_LARGER = 1.25;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Design px per pixel of the picture at zoom 1. */
const startScale = (picture: Size, place: PhotoPlace) => {
  const across = place.w / picture.w;
  const down = place.h / picture.h;

  return place.fit === 'contain'
    ? Math.min(across, down)
    : Math.max(across, down);
};

/** Until one pixel of the picture is one of the design. */
export const maxZoom = (picture: Size, place: PhotoPlace): number =>
  clamp(1 / startScale(picture, place), ZOOM_AT_LEAST, ZOOM_AT_MOST);

/** The picture's box in the place, which may reach outside of it. */
export const pictureBox = (
  framing: Framing,
  picture: Size,
  place: PhotoPlace,
): Box => {
  const scale = startScale(picture, place) * framing.zoom;
  const w = picture.w * scale;
  const h = picture.h * scale;

  return {
    x: place.w / 2 - framing.x * w,
    y: place.h / 2 - framing.y * h,
    w,
    h,
  };
};

/** Where the middle may be without a gap; centred while it's smaller. */
const fitMiddle = (at: number, size: number, place: number) => {
  const half = place / size / 2;

  return half >= 0.5 ? 0.5 : clamp(at, half, 1 - half);
};

/**
 * The nearest framing this place allows. Also how one made for another place
 * is carried over: the same point and zoom, as far as they fit.
 */
export const fitFraming = (
  framing: Framing,
  picture: Size,
  place: PhotoPlace,
): Framing => {
  const zoom = clamp(framing.zoom, 1, maxZoom(picture, place));
  const { w, h } = pictureBox({ ...framing, zoom }, picture, place);

  return {
    x: fitMiddle(framing.x, w, place.w),
    y: fitMiddle(framing.y, h, place.h),
    zoom,
  };
};

/** Moved by design px. */
export const moveBy = (
  framing: Framing,
  picture: Size,
  place: PhotoPlace,
  dx: number,
  dy: number,
): Framing => {
  const { w, h } = pictureBox(framing, picture, place);

  return fitFraming(
    { ...framing, x: framing.x - dx / w, y: framing.y - dy / h },
    picture,
    place,
  );
};

/** Zoomed, with what's under `at` (design px in the place) staying there. */
export const zoomTo = (
  framing: Framing,
  picture: Size,
  place: PhotoPlace,
  zoom: number,
  at: { x: number; y: number } = { x: place.w / 2, y: place.h / 2 },
): Framing => {
  const before = pictureBox(framing, picture, place);
  const next = clamp(zoom, 1, maxZoom(picture, place));
  const after = pictureBox({ ...framing, zoom: next }, picture, place);

  return fitFraming(
    {
      x: (at.x - before.x) / before.w - (at.x - place.w / 2) / after.w,
      y: (at.y - before.y) / before.h - (at.y - place.h / 2) / after.h,
      zoom: next,
    },
    picture,
    place,
  );
};

/** What's in the place, in the picture's own pixels. */
export const cropOf = (
  framing: Framing,
  picture: Size,
  place: PhotoPlace,
): Box => {
  const box = pictureBox(framing, picture, place);
  const scale = box.w / picture.w;
  const left = Math.max(0, -box.x);
  const top = Math.max(0, -box.y);

  return {
    x: left / scale,
    y: top / scale,
    w: (Math.min(place.w, box.x + box.w) - Math.max(0, box.x)) / scale,
    h: (Math.min(place.h, box.y + box.h) - Math.max(0, box.y)) / scale,
  };
};

/**
 * The stored picture's size: at most twice what it covers in the design, and
 * no more pixels than the crop has.
 */
export const outputSize = (
  framing: Framing,
  picture: Size,
  place: PhotoPlace,
): Size => {
  const crop = cropOf(framing, picture, place);
  const perPixel = startScale(picture, place) * framing.zoom;
  const scale = Math.min(
    1,
    MAX_SCALE * perPixel,
    Math.sqrt(MAX_IMAGE_PIXELS / (crop.w * crop.h)),
  );

  return {
    w: Math.max(1, Math.round(crop.w * scale)),
    h: Math.max(1, Math.round(crop.h * scale)),
  };
};

/** The picture cut for `from` no longer does for `to`. */
export const needsNewCut = (from: PhotoPlace, to: PhotoPlace): boolean =>
  Math.abs(from.w / from.h / (to.w / to.h) - 1) > SAME_RATIO ||
  (from.fit ?? 'cover') !== (to.fit ?? 'cover') ||
  to.w > from.w * MUCH_LARGER;
