import { installTranslationResilience } from 'translation-resilience';

/**
 * Browser page translators replace the text nodes React owns, and React then
 * crashes removing or inserting next to a node that is no longer where it
 * left it (`removeChild` / `insertBefore` NotFoundError, facebook/react#11538).
 * `translate="no"` on <html> stops Chrome's translator, not Yandex Browser's,
 * which caused most of these crashes in 2026.
 *
 * Two layers, installed before hydration (`src/instrumentation-client.ts`):
 * - `translation-resilience` puts displaced text back for Chrome's, Edge's
 *   and Firefox's translators, so translated text keeps updating.
 * - The guard below catches what that package doesn't recognize: Yandex's
 *   `<ya-tr-span>`, and whatever else moves React's nodes (an extension
 *   wrapping an image, Chrome's translator on iOS).
 */
export function installDomResilience(onEvent: DomEventListener) {
  const uninstallPackage = installTranslationResilience({ onEvent });
  const uninstallGuard = installMovedNodeGuard(onEvent);

  return () => {
    uninstallGuard();
    uninstallPackage();
  };
}

/** What a repair found, to tell who moved the node. Never any page text. */
export type MovedNode = {
  /** The node React meant: `img.absolute.inset-0`, `#text`. */
  node: string;
  /** Where React left it, and where it is now (null: out of the page). */
  expectedParent: string;
  actualParent: string | null;
  /** `<html>`'s classes and language: translators mark it. */
  html: string;
};

type DomEventListener = (message: string, moved?: MovedNode) => void;

const YANDEX_WRAPPER = 'ya-tr-span';

const isNotFoundError = (error: unknown) =>
  error instanceof DOMException && error.name === 'NotFoundError';

const describeNode = (node: Node) =>
  node instanceof Element
    ? [node.localName, ...Array.from(node.classList).slice(0, 5)].join('.')
    : node.nodeName;

const describeMove = (expected: Node, node: Node): MovedNode => {
  const { className, lang } = document.documentElement;

  return {
    node: describeNode(node),
    expectedParent: describeNode(expected),
    actualParent: node.parentNode && describeNode(node.parentNode),
    html: `${className} lang=${lang}`.slice(0, 200),
  };
};

/** The child of `parent` that holds `node`, when something wrapped it there. */
const wrapperIn = (parent: Node, node: Node): Node | null => {
  let current: Node | null = node;

  while (current && current.parentNode !== parent) current = current.parentNode;

  return current;
};

const isEmptied = (wrapper: Node) =>
  !wrapper.textContent &&
  !(wrapper as Element).querySelector?.('img, svg, video, canvas, input');

/**
 * A removal or insert that would throw NotFoundError does the closest safe
 * thing instead (remove from the actual parent, insert before the wrapper or
 * append) and says so through `onEvent`. Until 2026-12-30 it did so only next
 * to Yandex's wrappers and let the rest crash, so as not to hide a renderer
 * bug of ours. None of the crashes that got through led to one
 * (production-errors ticket 14), and each was the crash page mid-show. A bug
 * of ours still shows: as a `DOM repaired: moved node` report naming the
 * nodes.
 */
export function installMovedNodeGuard(onEvent: DomEventListener) {
  if (typeof Node !== 'function') return () => undefined;

  const proto = Node.prototype;
  const { removeChild, insertBefore } = proto;
  const source = (node: Node) =>
    (node.ownerDocument ?? document).querySelector(YANDEX_WRAPPER)
      ? 'Yandex'
      : 'moved node';

  proto.removeChild = function guardedRemoveChild<T extends Node>(
    this: Node,
    child: T,
  ): T {
    try {
      return removeChild.call(this, child) as T;
    } catch (error) {
      if (!isNotFoundError(error)) throw error;
      onEvent(
        `${source(this)}: removeChild of a displaced node`,
        describeMove(this, child),
      );

      const wrapper = wrapperIn(this, child);

      child.parentNode?.removeChild(child);
      // Not React's: a wrapper someone put around the node goes with it,
      // unless it holds something else too.
      if (wrapper && isEmptied(wrapper)) {
        removeChild.call(this, wrapper);
      }

      return child;
    }
  };

  proto.insertBefore = function guardedInsertBefore<T extends Node>(
    this: Node,
    node: T,
    child: Node | null,
  ): T {
    try {
      return insertBefore.call(this, node, child) as T;
    } catch (error) {
      if (!isNotFoundError(error) || !child) throw error;
      onEvent(
        `${source(this)}: insertBefore a displaced node`,
        describeMove(this, child),
      );

      // Null (it left this parent for good) appends.
      return insertBefore.call(this, node, wrapperIn(this, child)) as T;
    }
  };

  return () => {
    proto.removeChild = removeChild;
    proto.insertBefore = insertBefore;
  };
}

const REPORTED_AT_KEY = 'dom-repair-reported-at';
const REPORT_EVERY_MS = 24 * 60 * 60 * 1000;
const COLLECT_MS = 5000;

/**
 * Events that mean a crash was avoided (or the package itself failed). The
 * rest only say translation started ("translation signal detected, observing
 * document", "translation activity detected", "<html lang> changed …"):
 * common on Chrome with auto-translate even under `translate="no"`, and
 * harmless on their own.
 */
const REPAIR_EVENT =
  /^(removeChild|insertBefore|Yandex|moved node|internal error)/;

/** The first few moved nodes of the page load, for the report. */
const MAX_MOVED = 5;
const movedNodes: MovedNode[] = [];
const events = new Map<string, number>();
let reportScheduled = false;

/**
 * Posts one `/errors` report when a repair happens, 5 s after the first one so
 * a burst lands together, with every event of the page load so far as
 * context; at most once a day per browser. The message starts with
 * `DOM repaired:`, which keeps these apart from crash reports.
 */
export function reportDomRepair(message: string, moved?: MovedNode) {
  if (moved && movedNodes.length < MAX_MOVED) movedNodes.push(moved);
  events.set(message, (events.get(message) ?? 0) + 1);

  if (reportScheduled || !REPAIR_EVENT.test(message) || reportedRecently()) {
    return;
  }
  reportScheduled = true;
  window.setTimeout(() => sendDomRepairReport(message), COLLECT_MS);
}

function reportedRecently() {
  try {
    const at = Number(localStorage.getItem(REPORTED_AT_KEY));

    return at > 0 && Date.now() - at < REPORT_EVERY_MS;
  } catch {
    return false;
  }
}

function sendDomRepairReport(firstRepair: string) {
  const domRepairs = [...events].map(([message, count]) => ({
    message,
    count,
  }));

  try {
    localStorage.setItem(REPORTED_AT_KEY, String(Date.now()));
  } catch {
    // Storage full or blocked: report anyway.
  }

  void import('@/api/client')
    .then(({ api }) =>
      api.post('/errors', {
        message: `DOM repaired: ${firstRepair}`.slice(0, 300),
        userDetails: {
          platform: navigator.platform,
          userAgent: navigator.userAgent,
          language: navigator.language,
        },
        generalInfo: {
          domRepairs: domRepairs.slice(0, 20),
          ...(movedNodes.length > 0 && { movedNodes }),
        },
      }),
    )
    .catch(() => {});
}
