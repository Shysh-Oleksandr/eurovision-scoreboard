import { Design } from './design';
import { DesignColors, withShownColors } from './designColors';
import { mapElements } from './elements';

/**
 * How a design is drawn right now, where the document only says what to
 * follow: the colours of the picked country and the theme, and the size a
 * shrinking text came out at.
 */
export interface ShownAs {
  colors: DesignColors | null;
  /** Text element id → its size in design px. */
  sizes: ReadonlyMap<string, number>;
  /** The first place, for the flags that follow it (`follow`). */
  first?: { code: string; flag?: string } | null;
}

export const NOTHING_SHOWN: ShownAs = { colors: null, sizes: new Map() };

/**
 * The document with what it shows written into it, for apps from before these
 * keys: they draw the saved colours and sizes, whatever is picked. Ours keep
 * following (`maxSize` is what a shrinking text may grow back to). Done
 * whenever a design is saved, published or opened in the editor.
 */
export const asShown = (
  design: Design,
  { colors, sizes, first }: ShownAs,
): Design => {
  const colored = withShownColors(design, colors);
  const elements = mapElements(colored.elements, (el) => {
    if (el.type === 'flag' && el.follow && first) {
      return first.code === el.countryCode && first.flag === el.flag
        ? el
        : { ...el, countryCode: first.code, flag: first.flag };
    }
    const size = el.type === 'text' && el.fit ? sizes.get(el.id) : undefined;

    return el.type === 'text' && size !== undefined && size !== el.fontSize
      ? { ...el, fontSize: size, maxSize: el.maxSize ?? el.fontSize }
      : el;
  });

  return elements === colored.elements ? colored : { ...colored, elements };
};
