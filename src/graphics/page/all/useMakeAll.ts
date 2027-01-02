'use client';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { flushSync } from 'react-dom';

import { flagPicture, retryFlags } from '../../elements/FlagElement';
import { isImageReadable } from '../../export/exportNode';
import { Design, OneCountryParts, walkElements } from '../../model/design';
import { findElement } from '../../model/elements';
import { countryPartsOf } from '../../templates/countryParts';
import type { FillEntry } from '../../templates/countryParts';
import { suggestKind } from '../../templates/designKind';
import type { DesignKind } from '../../templates/designKind';
import type { FormField } from '../../templates/formFields';
import type { NewsMessage } from '../../templates/own/types';
import { designFor, DesignSource, FieldValues } from '../designFor';
import { useContestKey } from '../own/useOwnDesign';
import type { PagePhotos } from '../photo/usePagePhotos';

import { canMakeAll } from './canMakeAll';
import { keepAwake, untilVisible } from './keepAwake';
import { makePicture } from './makePicture';
import {
  knownMessages,
  MessageMode,
  messageOf,
  openingMode,
  setRowMessage,
} from './messages';
import { PictureName, pictureNames } from './pictureNames';
import {
  AllChoices,
  Carried,
  carryIn,
  carryOut,
  Gaps,
  gapsOf,
  isChanged,
  NO_CHOICES,
  ownTextPaths,
  photoPath,
  rowInput,
  RowSources,
  setRowText,
  setTick,
  sharedValues,
} from './rows';
import { FailReason, MadePicture, PictureRunner } from './runner';
import type { Scope } from './scopes';
import { useKeptList } from './useKeptList';
import { useScopes } from './useScopes';

/** What stands in the page's place for the form. */
export type AllView = 'form' | 'list' | 'pictures';

/** How an entry's picture is doing. */
export type PictureStatus = 'none' | 'ready' | 'old' | 'failed';

/** One entry of the list, with what its row and its tile show. */
export interface AllRow {
  entry: FillEntry;
  name: PictureName;
  isOn: boolean;
  status: PictureStatus;
  reason?: FailReason;
  picture?: MadePicture;
}

interface Options {
  source: DesignSource;
  /** Another one: another design was opened in this page's place. */
  requestId: unknown;
  /** Which design it is, also the next time it's opened. */
  designKey: string | null;
  /** The design's name and type, as far as they're known. */
  name: string;
  kind: DesignKind | undefined;
  /** The page's own: as it was saved or built, and what Country fills. */
  base: Design;
  parts: OneCountryParts | null;
  fields: readonly FormField[];
  values: FieldValues;
  setValues: (values: Map<string, unknown>) => void;
  /** Whose picture the form shows; null while it shows nobody's. */
  onScreen: string | null;
  nodeRef: React.RefObject<HTMLElement | null>;
  measured: () => { width: number; height: number } | null;
  photos: PagePhotos;
  /** Puts another background in when the theme's picture can't be read. */
  ensurePicture: () => Promise<void>;
  scale: number;
  isWide: boolean;
  /** After some were made. */
  onMade: () => void;
}

export interface MakeAll {
  /** The design can be made for everyone in the open contest. */
  isOffered: boolean;
  /** How many it starts with. */
  startCount: number;
  view: AllView;
  open: () => void;
  /** To the form, or from a phone's pictures to the list; stops first. */
  back: () => void;
  toForm: () => void;
  toList: () => void;
  toPictures: () => void;
  scopes: readonly Scope[];
  scope: Scope | undefined;
  setScope: (id: string) => void;
  rows: readonly AllRow[];
  tick: (codes: readonly string[], isOn: boolean) => void;
  gaps: Gaps;
  /** The entry in the picture, and the design it's drawn from. */
  shown: string | null;
  drawn: { base: Design; design: Design } | null;
  show: (code: string) => void;
  /** The row that's open, with its own fields. */
  openRow: string | null;
  setOpenRow: (code: string | null) => void;
  /** Opens a finished picture's row, and brings it into view. */
  edit: (code: string) => void;
  /** Counts those: the list scrolls to the open row with each. */
  edits: number;
  parts: OneCountryParts | null;
  setText: (path: string, text: string) => void;
  /** Where each entry's photo goes; null without a place for one. */
  photoId: string | null;
  isEach: boolean;
  setEach: (isEach: boolean) => void;
  /** Whose photo a fan's design has, and what that is. */
  makersCode: string | null;
  makersPhoto: string | undefined;
  /** A country's news: what it says; null for other designs. */
  message: {
    mode: MessageMode;
    setMode: (mode: MessageMode) => void;
    of: (code: string) => NewsMessage;
    setOf: (code: string, message: NewsMessage) => void;
  } | null;
  /** About who won, and whether that's known. */
  isWinner: boolean;
  hasResult: boolean;
  choices: AllChoices;
  update: (change: (choices: AllChoices) => AllChoices) => void;
  isChanged: boolean;
  /** Forgets what's set; returns what brings it back. */
  startAgain: () => () => void;
  /** What's set here is on the device the next time. */
  isKept: boolean;
  noteUnstored: () => void;
  status: 'idle' | 'running' | 'stopping';
  wasStopped: boolean;
  /**
   * While they're made: the last finished one, over the node. An export shows
   * the node in its full size, which would flash with every picture.
   */
  cover: string | null;
  /** Finished, whether ticked now or not, and not saved as they are. */
  unsavedCount: (isSaved: (row: AllRow) => boolean) => number;
  /** Made once, so there's something to see in the grid. */
  hasPictures: boolean;
  make: (codes: readonly string[]) => void;
  stop: () => void;
}

/** The text of A country's news. */
const MESSAGE_PATH = 'el.message.text';

/** Types whose photo is of the one they're about. */
const PHOTO_EACH: ReadonlySet<DesignKind> = new Set([
  'voting-recap',
  'song-card',
]);

/** Which picture of a design is the photo: ours say so, else the largest. */
function photoPlaceOf(
  design: Design,
  parts: OneCountryParts | null,
  fields: readonly FormField[],
): string | null {
  const places = fields.flatMap((f) => {
    if (f.group !== 'photo' || !f.elementId || f.elementId === parts?.picture) {
      return [];
    }
    const el = findElement(design.elements, f.elementId)?.el;

    return [{ id: f.elementId, size: (el?.w ?? 0) * (el?.h ?? 0) }];
  });

  return places.sort((a, b) => b.size - a.size)[0]?.id ?? null;
}

/** Everything about a picture but its id, which is new with every build. */
const keyOfDesign = (design: Design) =>
  JSON.stringify({ ...design, id: undefined });

/**
 * "Make all 26" (docs/graphics-studio.md §16): the list in the form's place,
 * and the pictures made from it one at a time, in the node that's on the page.
 */
export function useMakeAll({
  source,
  requestId,
  designKey,
  name,
  kind,
  base,
  parts: formParts,
  fields,
  values,
  setValues,
  onScreen,
  nodeRef,
  measured,
  photos,
  ensurePicture,
  scale,
  isWide,
  onMade,
}: Options): MakeAll {
  const ownId = source.kind === 'own' ? source.own.id : undefined;
  const type = useMemo(
    () => kind ?? suggestKind(base, name),
    // A design's type doesn't change with its entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kind, requestId, name],
  );
  const { scopes, opening } = useScopes(type === 'winner');
  const [view, setView] = useState<AllView>('form');
  const [selected, setSelected] = useState<string | null>(null);
  const [drawing, setDrawing] = useState<string | null>(null);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [edits, setEdits] = useState(0);
  const latest = useRef<{
    build: (code: string) => { drawn: { design: Design } } | null;
    keyOf: (code: string) => string;
    photoId: string | null;
    scale: number;
    measured: Options['measured'];
  } | null>(null);
  const [runner] = useState(
    () =>
      new PictureRunner({
        keyOf: (code) => latest.current!.keyOf(code),
        make: (code) => {
          const now = latest.current!;

          return makePicture({
            design: now.build(code)!.drawn.design,
            photoId: now.photoId,
            scale: now.scale,
            // In the page before the next line runs: never the one before.
            show: () => flushSync(() => setDrawing(code)),
            getNode: () => nodeRef.current,
            measured: () => latest.current!.measured(),
          });
        },
        untilVisible,
      }),
  );
  const {
    status,
    wasStopped,
    latest: lastMade,
    made,
    failed,
  } = useSyncExternalStore(runner.subscribe, runner.getState, runner.getState);
  const carried = useRef<Carried>({});
  const isOffered = canMakeAll(base, ownId, formParts, opening?.entries ?? []);
  const contestKey = useContestKey();
  const { choices, setChoices, isKept, noteUnstored } = useKeptList(
    isOffered && designKey ? `${designKey} ${contestKey}` : null,
  );
  const isOpen = isOffered && view !== 'form';
  const scope = scopes.find((s) => s.id === choices.scope) ?? opening;
  const entries = useMemo(() => scope?.entries ?? [], [scope]);

  // Ours have their texts only while they're about somebody.
  const [first] = entries;
  const parts = useMemo(() => {
    if (formParts || source.kind !== 'own' || !first) return formParts;
    const filled = countryPartsOf(designFor(source, first, new Map()).base);

    return filled?.kind === 'one' ? filled : null;
  }, [formParts, source, first]);

  const photoId = useMemo(
    () => photoPlaceOf(base, parts, fields),
    [base, parts, fields],
  );
  const isEach =
    !!photoId &&
    (choices.photoMode ?? (PHOTO_EACH.has(type) ? 'each' : 'same')) === 'each';
  const makersCode =
    source.kind === 'saved' ? source.country?.home.code ?? null : null;
  const makersPhoto = useMemo(() => {
    if (source.kind !== 'saved' || !photoId) return undefined;
    const el = findElement(source.design.elements, photoId)?.el;

    return el?.type === 'image' ? el.src : undefined;
  }, [source, photoId]);

  // Words typed in the form stand for all: there's nothing to choose then.
  const news =
    source.kind === 'own' && ownId === 'news' && !values.has(MESSAGE_PATH)
      ? source.input
      : null;
  const known = useMemo(() => news && knownMessages(news.facts), [news]);
  const mode =
    choices.message ??
    openingMode(!!news?.facts.edition, news?.choices.message ?? 'in');
  const { messages } = choices;
  const sayingOf = useMemo(
    () =>
      known
        ? (code: string) => messageOf({ messages }, mode, known, code)
        : undefined,
    [known, messages, mode],
  );
  const sources = useMemo<RowSources | null>(
    () =>
      parts && {
        form: values,
        parts,
        photoId,
        isEach,
        makersCode,
        choices,
        messageOf: sayingOf,
      },
    [values, parts, photoId, isEach, makersCode, choices, sayingOf],
  );
  // Finished pictures are looked after also while the form is back.
  const isInUse = isOpen || (isOffered && made.size > 0);
  const shared = useMemo(
    () =>
      parts && isInUse
        ? sharedValues({ form: values, parts, photoId, isEach })
        : null,
    [values, parts, photoId, isEach, isInUse],
  );
  const byCode = useMemo(
    () => new Map(entries.map((e) => [e.code, e])),
    [entries],
  );
  // A row is built again when something of its own changes, or of all.
  const built = useMemo(
    () =>
      new Map<
        string,
        {
          of: readonly unknown[];
          drawn: ReturnType<typeof designFor>;
          key?: string;
        }
      >(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source, shared, photoId, isEach, makersCode],
  );
  const build = useCallback(
    (code: string) => {
      const entry = byCode.get(code);

      if (!entry || !sources || !shared) return null;
      const of = [
        entry,
        choices.texts[code],
        choices.photos[code],
        sources.messageOf?.(code),
      ];
      const last = built.get(code);

      if (last && last.of.every((part, i) => part === of[i])) return last;
      const input = rowInput(sources, shared, code);
      const next = {
        of,
        drawn: designFor(source, entry, input.values, input.choices),
      };

      built.set(code, next);

      return next;
    },
    [byCode, sources, shared, choices, built, source],
  );
  const keyOf = useCallback(
    (code: string) => {
      const row = build(code) as { drawn: { design: Design }; key?: string };

      if (!row) return '';
      row.key ??= keyOfDesign(row.drawn.design);

      return row.key;
    },
    [build],
  );

  const shown =
    drawing ??
    (selected && byCode.has(selected) ? selected : entries[0]?.code ?? null);
  const drawn = isOpen && shown ? build(shown)?.drawn ?? null : null;

  /* ---------------- making them ---------------- */
  latest.current = { build, keyOf, photoId, scale, measured };
  const release = useRef<(() => void) | null>(null);

  useEffect(() => {
    runner.enter();

    return () => {
      runner.leave();
      release.current?.();
      release.current = null;
    };
  }, [runner]);

  // Another design in this page's place.
  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;

      return;
    }
    runner.leave();
    runner.enter();
    carried.current = {};
    setView('form');
    setSelected(null);
    setDrawing(null);
    setOpenRow(null);
  }, [requestId, runner]);

  const names = useMemo(() => pictureNames(entries), [entries]);
  const rows = useMemo(
    (): AllRow[] =>
      isInUse
        ? entries.map((entry): AllRow => {
            const { code } = entry;
            const picture = made.get(code);
            const failure = failed.get(code);
            const key = picture || failure ? keyOf(code) : '';
            const hasFailed = failure?.key === key;

            return {
              entry,
              name: names.get(code)!,
              isOn: !choices.off[code],
              status: hasFailed
                ? 'failed'
                : !picture
                ? 'none'
                : picture.key === key
                ? 'ready'
                : 'old',
              ...(hasFailed ? { reason: failure.reason } : {}),
              ...(picture ? { picture } : {}),
            };
          })
        : [],
    [isInUse, entries, made, failed, keyOf, names, choices.off],
  );
  const gaps = useMemo<Gaps>(
    () =>
      sources && isOpen
        ? gapsOf(sources, makersPhoto, entries)
        : { photo: 0, song: 0, number: 0 },
    [sources, isOpen, makersPhoto, entries],
  );

  const make = (codes: readonly string[]) => {
    if (!codes.length || runner.isRunning) return;
    // In the press itself, or the phone refuses.
    release.current?.();
    release.current = keepAwake();
    setOpenRow(null);
    setView('pictures');
    if ([...failed.values()].some((f) => f.reason === 'flag')) retryFlags();
    const isAgain = codes.every((code) => made.has(code) || failed.has(code));
    const ticked = entries
      .map((e) => e.code)
      .filter((code) => !choices.off[code]);
    const run = async () => {
      await ensurePicture();
      // All flags before the first picture: a connection that goes meanwhile
      // doesn't matter then.
      await Promise.all(
        codes.flatMap((code) => {
          const flags: Promise<boolean>[] = [];
          const design = latest.current?.build(code)?.drawn.design;

          walkElements(design?.elements ?? [], (el) => {
            if (el.type === 'flag' && !el.follow) {
              flags.push(isImageReadable(flagPicture(el)));
            }
          });

          return flags;
        }),
      );
      await runner.run(codes);
      const end = runner.getState();
      const done = codes.filter((code) => end.made.has(code));

      setDrawing(null);
      if (done.length) onMade();
      // Stopped: the last one made. Made again: that one. Else the first.
      setSelected(
        (end.wasStopped
          ? done[done.length - 1]
          : isAgain
          ? done[0]
          : ticked[0]) ?? codes[0],
      );
    };

    run()
      .catch((err) => console.error('Pictures not made', err))
      .finally(() => {
        release.current?.();
        release.current = null;
      });
  };

  /* ---------------- to and fro ---------------- */
  const paths = useMemo(
    () => ({
      texts: parts ? ownTextPaths(parts) : [],
      photo: photoId && photoPath(photoId),
    }),
    [parts, photoId],
  );
  const open = () => {
    // Some photo places are as large as their picture: note it while it's
    // there.
    if (photoId) photos.placeOf(photoId);
    if (onScreen) {
      const next = carryIn(
        choices,
        values,
        paths,
        onScreen,
        carried.current,
        () => '',
      );

      carried.current = next.carried;
      setChoices(next.choices);
      setSelected(onScreen);
    }
    setOpenRow(null);
    setView(isWide && made.size > 0 ? 'pictures' : 'list');
  };
  const toForm = () => {
    if (onScreen) {
      const next = carryOut(
        choices,
        values,
        // One photo for all is the form's own.
        { texts: paths.texts, photo: isEach ? paths.photo : null },
        onScreen,
      );

      carried.current = next.carried;
      if (next.isNew) setValues(next.form);
    }
    setView('form');
  };
  const back = () => {
    if (runner.isRunning) runner.stop();
    else if (view === 'pictures' && !isWide) setView('list');
    else toForm();
  };
  const update = useCallback(
    (change: (choices: AllChoices) => AllChoices) => setChoices(change),
    [setChoices],
  );
  const tick = useCallback(
    (codes: readonly string[], isOn: boolean) =>
      setChoices((c) => setTick(c, codes, isOn)),
    [setChoices],
  );

  return {
    isOffered,
    startCount: opening?.entries.length ?? 0,
    view: isOpen ? view : 'form',
    open,
    back,
    toForm,
    toList: () => {
      setOpenRow(null);
      setView('list');
    },
    toPictures: () => {
      setOpenRow(null);
      setView('pictures');
    },
    scopes,
    scope,
    setScope: (id) => setChoices((c) => ({ ...c, scope: id })),
    rows,
    tick,
    gaps,
    shown,
    drawn,
    show: setSelected,
    openRow,
    setOpenRow,
    edit: (code) => {
      setSelected(code);
      setOpenRow(code);
      setEdits((n) => n + 1);
      if (!isWide) setView('list');
    },
    edits,
    parts,
    setText: (path, text) => {
      if (openRow) setChoices((c) => setRowText(c, openRow, path, text));
    },
    photoId,
    isEach,
    setEach: (each) =>
      setChoices((c) => ({ ...c, photoMode: each ? 'each' : 'same' })),
    makersCode,
    makersPhoto,
    message:
      known && sayingOf
        ? {
            mode,
            setMode: (next) =>
              setChoices((c) => ({ ...c, message: next, messages: {} })),
            of: sayingOf,
            setOf: (code, next) =>
              setChoices((c) => setRowMessage(c, mode, known, code, next)),
          }
        : null,
    isWinner: type === 'winner',
    hasResult: entries.some((e) => e.final !== undefined),
    choices,
    update,
    isChanged: isChanged(choices),
    startAgain: () => {
      setChoices({ ...NO_CHOICES });
      setOpenRow(null);

      return () => setChoices(choices);
    },
    isKept,
    noteUnstored,
    status,
    wasStopped,
    cover: status === 'idle' ? null : lastMade?.thumb ?? null,
    unsavedCount: (isSaved) =>
      rows.filter((row) => row.status === 'ready' && !isSaved(row)).length,
    hasPictures: made.size > 0 || failed.size > 0,
    make,
    stop: () => runner.stop(),
  };
}
