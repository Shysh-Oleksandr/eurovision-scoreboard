import { clamp } from './motion';

/**
 * A flag as cloth: its image cut into thin strips, each moved along a wave
 * and lit by the wave's slope. A plain 2D canvas on purpose: it can draw
 * uploaded flags from another origin, which WebGL refuses, and it needs no
 * library.
 */
export class FlagCloth {
  /** Free room around the flag for the wave. */
  readonly pad: number;

  private readonly ctx: CanvasRenderingContext2D | null;

  private readonly source: HTMLCanvasElement;

  constructor(
    canvas: HTMLCanvasElement,
    image: HTMLImageElement,
    private readonly width: number,
    private readonly height: number,
    private readonly options: {
      /** Held along its left edge: the wave grows towards the free end. */
      onPole: boolean;
      pixelRatio: number;
      /** Strip width in device pixels. */
      strip: number;
    },
  ) {
    const { onPole, pixelRatio } = options;

    this.pad = Math.round(height * (onPole ? 0.6 : 0.4));
    canvas.width = Math.round((width + this.pad * 2) * pixelRatio);
    canvas.height = Math.round((height + this.pad * 2) * pixelRatio);
    Object.assign(canvas.style, {
      width: `${width + this.pad * 2}px`,
      height: `${height + this.pad * 2}px`,
      left: `${-this.pad}px`,
      top: `${-this.pad}px`,
    });
    this.ctx = canvas.getContext('2d');

    // Drawn once at its size (cropped to 3:2 like the board's flags), so an
    // SVG isn't rasterized for every strip.
    this.source = document.createElement('canvas');
    this.source.width = Math.round(width * pixelRatio);
    this.source.height = Math.round(height * pixelRatio);

    const naturalWidth = image.naturalWidth || 3;
    const naturalHeight = image.naturalHeight || 2;
    const scale = Math.max(
      this.source.width / naturalWidth,
      this.source.height / naturalHeight,
    );
    const w = naturalWidth * scale;
    const h = naturalHeight * scale;

    this.source
      .getContext('2d')
      ?.drawImage(
        image,
        (this.source.width - w) / 2,
        (this.source.height - h) / 2,
        w,
        h,
      );
  }

  /** Gives its memory back now, not when it's collected (iPhones run out). */
  release() {
    [this.source, this.ctx?.canvas].forEach((canvas) => {
      if (!canvas) return;
      canvas.width = 0;
      canvas.height = 0;
    });
  }

  /**
   * `amplitude`: the wave's height in px. `lag`: how far the free end trails
   * behind a moving pole, in px (down when positive).
   */
  draw(t: number, amplitude: number, lag = 0) {
    const { ctx, source, width, height, pad } = this;
    const { onPole, pixelRatio, strip } = this.options;

    if (!ctx) return;

    const s = t / 1000;
    const wave = (u: number, phase: number) => {
      const hold = onPole ? u ** 0.75 : 0.45 + 0.55 * u;

      return (
        hold *
          amplitude *
          (Math.sin(u * 7.4 - s * 6.2 + phase) +
            0.38 * Math.sin(u * 14.5 - s * 9.1 + 1.3 + phase * 1.7)) +
        lag * u * u
      );
    };
    // Folds take up some of the width.
    const pull =
      1 -
      clamp(amplitude / height, 0, 0.12) * 0.55 -
      Math.min(0.1, Math.abs(lag) / height / 6);
    // Whole device pixels, so no seams show between strips.
    const total = Math.round(width * pull * pixelRatio);
    const offset = Math.round(pad * pixelRatio);
    const sourceStep = source.width / total;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    for (let x = 0; x < total; x += strip) {
      const u = x / total;
      const top = wave(u, 0) * pixelRatio;
      const bottom = wave(u, 0.42) * pixelRatio;
      const slope =
        (wave(u + 0.012, 0.2) - wave(u - 0.012, 0.2)) / (0.024 * width);
      const w = Math.min(strip, total - x);
      const h = source.height + bottom - top;

      ctx.drawImage(
        source,
        x * sourceStep,
        0,
        Math.max(1, w * sourceStep),
        source.height,
        offset + x,
        offset + top,
        w,
        h,
      );

      const light = clamp(slope * 1.6, -1, 1);

      ctx.fillStyle =
        light > 0
          ? `rgba(8, 10, 30, ${light * 0.42})`
          : `rgba(255, 255, 255, ${-light * 0.26})`;
      ctx.fillRect(offset + x, offset + top, w, h);
    }
  }
}
