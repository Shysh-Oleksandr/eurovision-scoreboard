/**
 * Keeps a node at its design size while it is captured.
 *
 * The preview's zoom is a `transform` React writes on the very node an export
 * snapshots. When the window (or a phone's keyboard, or a sheet) changed size
 * during a capture, React wrote the new zoom back and the picture came out
 * far too large and cut off. So what is written meanwhile is taken off again
 * before the capture can see it (an observer runs before any other task), and
 * put back at the end: the newest zoom, not the one from the start.
 */
const HELD = ['transform', 'width', 'height'] as const;

export function holdStill(
  node: HTMLElement,
  size: { width: number; height: number },
): () => void {
  const wanted = {
    transform: 'none',
    width: `${size.width}px`,
    height: `${size.height}px`,
  };
  const before = {
    transform: node.style.transform,
    width: node.style.width,
    height: node.style.height,
  };
  const hold = () =>
    HELD.forEach((key) => {
      if (node.style[key] !== wanted[key]) node.style[key] = wanted[key];
    });
  const observer = new MutationObserver(() => {
    HELD.forEach((key) => {
      if (node.style[key] !== wanted[key]) before[key] = node.style[key];
    });
    hold();
    // Our own writes aren't news.
    observer.takeRecords();
  });

  hold();
  observer.observe(node, { attributes: true, attributeFilter: ['style'] });

  return () => {
    observer.disconnect();
    HELD.forEach((key) => {
      node.style[key] = before[key];
    });
  };
}
