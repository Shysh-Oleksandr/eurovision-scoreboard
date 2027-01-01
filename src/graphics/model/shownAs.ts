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
}

export const NOTHING_SHOWN: ShownAs = { colors: null, sizes: new Map() };

/**
 * The document with what it shows written into it, for apps from before these
 * keys: they draw the saved colours and sizes, whatever is picked. Ours keep
 * following (`maxSize` is what a shrinking text may grow back to). Done
 * whenever a design is saved, published or opened in the editor.
 */
export const asShown = (design: Design, { colors, sizes }: ShownAs): Design => {
  const colored = withShownColors(design, colors);
  const elements = mapElements(colored.elements, (el) => {
    const size = el.type === 'text' && el.fit ? sizes.get(el.id) : undefined;

    return el.type === 'text' && size !== undefined && size !== el.fontSize
      ? { ...el, fontSize: size, maxSize: el.maxSize ?? el.fontSize }
      : el;
  });

  return elements === colored.elements ? colored : { ...colored, elements };
};
