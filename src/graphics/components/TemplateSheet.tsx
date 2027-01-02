'use client';
import {
  AlertTriangle,
  ChevronLeft,
  Copy,
  Download,
  Images,
  PencilLine,
  RotateCcw,
  Share2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { ExportEngine, exportNode } from '../export/exportNode';
import {
  copyImage,
  downloadImage,
  ImageActionMessages,
  shareImage,
  slugify,
} from '../export/imageActions';
import {
  DataBinding,
  Design,
  OneCountryParts,
  parseDesign,
  walkElements,
} from '../model/design';
import type { DesignColors } from '../model/designColors';
import {
  collectScoreboards,
  countDesignDataReaders,
  mapElements,
  usesStageData,
} from '../model/elements';
import { newElementId } from '../model/serialize';
import { asShown, ShownAs } from '../model/shownAs';
import AllFoot from '../page/all/AllFoot';
import AllList from '../page/all/AllList';
import { AllNews } from '../page/all/AllNews';
import AllPictures from '../page/all/AllPictures';
import { pictureFile } from '../page/all/pictureNames';
import RowPhotoWindow from '../page/all/RowPhotoWindow';
import { useLeaveGuard } from '../page/all/useLeaveGuard';
import { AllRow, useMakeAll } from '../page/all/useMakeAll';
import { useRowPhotos } from '../page/all/useRowPhotos';
import { useSaveAll } from '../page/all/useSaveAll';
import { SlotEntry, toSlotEntry } from '../page/CountriesField';
import { DesignSource, fillDesign } from '../page/designFor';
import DesignForm, {
  DesignFormHandle,
  OneCountryField,
  SlotCountryField,
} from '../page/DesignForm';
import DesignPicture from '../page/DesignPicture';
import { findFillEntry } from '../page/fillEntries';
import { OwnFirst, OwnLast, OwnListOption } from '../page/own/OwnControls';
import { ownFields, useOwnValues } from '../page/own/ownFields';
import { useOwnDesign } from '../page/own/useOwnDesign';
import { usePictureFallback } from '../page/own/usePictureFallback';
import { usePagePhotos } from '../page/photo/usePagePhotos';
import PictureTargets from '../page/PictureTargets';
import { pictureTargets } from '../page/pressable';
import { useFillGroups } from '../page/useFillGroups';
import { useKeyboardRoom } from '../page/useKeyboardRoom';
import { DesignDataProvider, useDesignData } from '../render/DesignDataContext';
import {
  ShrinkFitContext,
  TextFitContext,
  TextFitResult,
} from '../render/textFit';
import {
  TemplateSheetRequest,
  useGraphicsStudioStore,
} from '../state/graphicsStudioStore';
import {
  copiedCountry,
  countryPartsOf,
  FillEntry,
  filledTexts,
  savedCountries,
} from '../templates/countryParts';
import { formFieldsOf } from '../templates/formFields';
import { originOf } from '../templates/own/madeFrom';

import { DesignCounts, DesignPost, MoreByCreator } from './DesignPost';

import { useReportDesignDuplicateMutation } from '@/api/designs';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal/Modal';
import { IconButton } from '@/graphics/editor/ui/controls';
import { useThemeName } from '@/graphics/editor/useEditorContext';
import { toast } from '@/helpers/toast';
import { useBackHandler } from '@/hooks/useBackHandler';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { IS_NATIVE_APP } from '@/native/platform';
import { openProfileContent } from '@/state/profileContentRequestStore';
import { useAuthStore } from '@/state/useAuthStore';

import '@/graphics/editor/editor.css';
import '@/graphics/page/designPage.css';
import '@/graphics/page/all/makeAll.css';

type Result =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; dataUrl: string; width: number; height: number }
  | { kind: 'failed' };

const SCALE = 2;
const NOT_OURS = {};
/** The Country field of ours while there's nobody to show. */
const NO_COUNTRY: OneCountryParts = {
  kind: 'one',
  home: { code: '', name: '' },
};

const InaccessibleNote: React.FC<{ onManual: () => void }> = ({ onManual }) => {
  const t = useTranslations('graphics.sheet');
  const { inaccessible } = useDesignData();

  if (!inaccessible) return null;

  return (
    <div className="gfx-note gfx-note--warn gfx-note--wide" role="status">
      <span className="gfx-note-ic">
        <AlertTriangle className="size-4" />
      </span>
      <span className="gfx-note-body">
        <b>{t('inaccessible', { name: inaccessible.contestName })}</b>{' '}
        {t('showingLive')}{' '}
        <button type="button" className="gfx-link" onClick={onManual}>
          {t('useManual')}
        </button>
      </span>
    </div>
  );
};

/** Says whose rows a live-bound preview shows: yours, or the sample's. */
const LiveDataNote: React.FC<{ design: Design }> = ({ design }) => {
  const t = useTranslations('graphics.sheet');
  const { isSample, inaccessible, nextStageLabels } = useDesignData();

  if (
    design.data.source !== 'live' ||
    inaccessible ||
    countDesignDataReaders(design.elements) === 0
  ) {
    return null;
  }

  // Who takes part is the contest's own, also before any result.
  // Who goes through is the sample's until a stage is over.
  const isMadeUp =
    (isSample && usesStageData(design.elements)) ||
    (nextStageLabels === null &&
      collectScoreboards(design.elements).some((el) => el.only));

  return <>{`, ${isMadeUp ? t('withSample') : t('withYourContest')}`}</>;
};

interface Props {
  request: TemplateSheetRequest;
  onClose: () => void;
}

/**
 * The design sheet (handoff §3): a design's fillable fields (if any) as a
 * short form, the live preview, Generate → result card, and "Open in
 * editor" — a remix for someone else's design, a local copy that keeps the
 * cloud id for your own. Rendered above the Graphics modal; also the
 * landing for `?design=` links.
 */
const TemplateSheet: React.FC<Props> = ({ request, onClose }) => {
  const t = useTranslations('graphics.sheet');
  const tx = useTranslations('graphics.export');
  const tg = useTranslations('graphics.gallery');
  const tl = useTranslations('widgets');
  const tc = useTranslations('common');
  const tp = useTranslations('graphics.page');
  const to = useTranslations('graphics.own');
  const ta = useTranslations('graphics.all');
  const phone = !useMediaQuery('(min-width: 576px)');
  // The form beside the picture, once both have room.
  const wide = useMediaQuery('(min-width: 840px)');
  const user = useAuthStore((s) => s.user);
  const openEditor = useGraphicsStudioStore((s) => s.openEditor);
  const openSheet = useGraphicsStudioStore((s) => s.openSheet);
  const setGalleryOpen = useGraphicsStudioStore((s) => s.setGraphicsModalOpen);
  const galleryOpen = useGraphicsStudioStore((s) => s.isGraphicsModalOpen);
  const galleryTab = useGraphicsStudioStore((s) => s.galleryTab);
  const { mutate: reportDuplicate } = useReportDesignDuplicateMutation();
  // The form edits a map of field values; the design shown is always the
  // template with those values applied in order, so re-fitting the canvas
  // size never compounds (every change re-derives from the original).
  // A picked country goes in first, so what's typed after it wins.
  const [values, setValues] = useState<Map<string, unknown>>(new Map());
  const [picked, setPicked] = useState<FillEntry | null>(null);
  const fill = useFillGroups();
  // Our designs are built again with every choice; a fan's is as it was saved.
  const ownValues = useOwnValues(values);
  const own = useOwnDesign(
    request.source.kind === 'own' ? request.source : NOT_OURS,
    fill,
    ownValues,
    values.get('data') as DataBinding | undefined,
  );
  const base = own?.design ?? request.design;
  const parts = useMemo(() => countryPartsOf(base, fill.own), [base, fill.own]);
  const oneCountry = parts?.kind === 'one' ? parts : null;
  const slotParts = parts && parts.kind !== 'one' ? parts : null;
  const savedSlots = useMemo(
    () =>
      slotParts
        ? savedCountries(base, slotParts, fill.own).map(toSlotEntry)
        : [],
    [base, slotParts, fill.own],
  );
  const [slotEntries, setSlotEntries] = useState<SlotEntry[] | null>(null);
  // Points and places follow the open contest while the page is open.
  const entry = useMemo(
    () => picked && (findFillEntry(fill.groups, picked.code) ?? picked),
    [picked, fill.groups],
  );
  const drawn = useMemo<DesignSource>(
    () =>
      own
        ? { kind: 'own', own: own.own, input: own.input }
        : {
            kind: 'saved',
            design: request.design,
            country: oneCountry,
            names: fill.own,
          },
    [own, request.design, oneCountry, fill.own],
  );
  const design = useMemo(
    () =>
      fillDesign(
        drawn,
        base,
        entry,
        values,
        slotEntries && slotParts && { parts: slotParts, entries: slotEntries },
      ),
    [drawn, base, entry, values, slotEntries, slotParts],
  );
  const remember = own?.remember;
  const setField = useCallback(
    (path: string, value: unknown) => {
      remember?.(path, value);
      setValues((prev) => new Map(prev).set(path, value));
    },
    [remember],
  );
  const clearFields = useCallback((paths: string[]) => {
    setValues((prev) => {
      const kept = new Map(prev);

      paths.forEach((path) => kept.delete(path));

      return kept;
    });
  }, []);
  const isCountryEmpty = !!own?.own.canBeEmpty && !own.entry;
  const country = useMemo<OneCountryField | undefined>(
    () =>
      oneCountry || isCountryEmpty
        ? {
            parts: oneCountry ?? NO_COUNTRY,
            picked: own ? own.entry : entry,
            isEmpty: isCountryEmpty,
            note: isCountryEmpty ? to('noResult') : undefined,
            onPick: (next) => {
              if (own) own.pick(next);
              // The design's own country is what its maker saved.
              else setPicked(next.code === oneCountry?.home.code ? null : next);
              // A new country fills its texts again, typed ones too.
              setValues((prev) => {
                const kept = new Map(prev);

                if (oneCountry) {
                  filledTexts(oneCountry).forEach((id) =>
                    kept.delete(`el.${id}.text`),
                  );
                }

                return kept;
              });
            },
          }
        : undefined,
    [oneCountry, isCountryEmpty, entry, own, to],
  );
  const slots = useMemo<SlotCountryField | undefined>(() => {
    if (!slotParts) return undefined;
    const entries = slotEntries ?? savedSlots;

    return {
      parts: slotParts,
      entries,
      onChange: (next) => {
        setSlotEntries(next);
        // A place that got another country gets its name too.
        setValues((prev) => {
          const kept = new Map(prev);

          slotParts.slots.forEach(({ name }, i) => {
            if (name && next[i]?.uid !== entries[i]?.uid) {
              kept.delete(`el.${name}.text`);
            }
          });

          return kept;
        });
      },
    };
  }, [slotParts, slotEntries, savedSlots]);
  const themeName = useThemeName(design);
  const [result, setResult] = useState<Result>({ kind: 'idle' });
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const keepsPhotoRef = useRef<(src: string) => boolean>(() => false);
  const pagePhotos = usePagePhotos({
    design,
    values,
    onField: setField,
    nodeRef,
    photoPlace: own?.photoPlace,
    isKept: (src) => keepsPhotoRef.current(src),
  });
  const measuredRef = useRef<{ width: number; height: number } | null>(null);
  const fields = useMemo(
    () =>
      own
        ? ownFields(own, (label, n) => to(`field.${label}`, { n }))
        : formFieldsOf(base),
    [own, base, to],
  );
  const { fellBack, ensure } = usePictureFallback(own);
  const title =
    request.source.kind === 'builtin'
      ? tg(`templates.${request.source.templateId}.name`)
      : (request.source.kind === 'cloud' && request.source.record.name) ||
        design.name;
  const markUsedRef = useRef<() => void>(() => {});
  const all = useMakeAll({
    source: drawn,
    requestId: request,
    designKey:
      request.source.kind === 'own'
        ? `own:${request.source.id}`
        : request.source.kind === 'cloud'
        ? request.source.record._id
        : null,
    name: request.source.kind === 'cloud' ? request.source.record.name : '',
    kind:
      own?.own.kind ??
      (request.source.kind === 'cloud'
        ? request.source.record.kind
        : undefined),
    base,
    parts: oneCountry,
    fields,
    values,
    setValues,
    onScreen: isCountryEmpty
      ? null
      : (own ? own.entry : entry)?.code ?? oneCountry?.home.code ?? null,
    nodeRef,
    measured: () => measuredRef.current,
    photos: pagePhotos,
    ensurePicture: ensure,
    scale: SCALE,
    isWide: wide,
    onMade: () => markUsedRef.current(),
  });
  const rowPhotos = useRowPhotos({
    all,
    placeOf: pagePhotos.placeOf,
    isInForm: (src) => [...values.values()].includes(src),
  });

  keepsPhotoRef.current = (src) =>
    Object.values(all.choices.photos).some((photo) => photo.src === src);
  const saving = useSaveAll(
    `${title}, ${fill.contestName}`,
    all.status !== 'idle',
  );
  const isAllOpen = all.view !== 'form';
  const unsaved = all.unsavedCount(saving.isSaved);
  const { leave, question } = useLeaveGuard({
    count: unsaved,
    hasPhotos: Object.keys(all.choices.photos).length > 0,
    isKept: all.isKept,
    onAsk: all.stop,
    layer: request.layer,
  });

  // Esc and Android's Back leave the list, not the page.
  useBackHandler(isAllOpen, all.back, { closesOnEscape: true });
  // Changed texts shrink to fit their boxes; the editor gets these sizes.
  const fitsRef = useRef(new Map<string, number>());
  const shownBase = all.drawn?.base ?? base;
  const textFit = useMemo(() => {
    const saved = new Map<string, string>();

    walkElements(shownBase.elements, (el) => {
      if (el.type === 'text') saved.set(el.id, el.text);
    });
    fitsRef.current = new Map();

    return {
      saved,
      onFit: (id: string, fit: TextFitResult) =>
        void fitsRef.current.set(id, fit.size),
    };
  }, [shownBase]);
  // What it shows where it only says what to follow (model/shownAs.ts).
  const colorsRef = useRef<DesignColors | null>(null);
  const sizesRef = useRef(new Map<string, number>());
  const firstRef = useRef<ShownAs['first']>(null);
  const keepColors = useCallback(
    (colors: DesignColors | null, first: ShownAs['first']) => {
      colorsRef.current = colors;
      firstRef.current = first;
    },
    [],
  );
  const keepSize = useCallback((id: string, size: number) => {
    sizesRef.current.set(id, size);
  }, []);
  const resultRef = useRef<HTMLElement | null>(null);
  const engineRef = useRef<ExportEngine>('snapdom');
  const busyRef = useRef(false);

  const { source } = request;
  const cloud = source.kind === 'cloud' ? source.record : null;
  const countsOf = (record: typeof cloud): DesignCounts => ({
    likes: record?.likes ?? 0,
    saves: record?.saves ?? 0,
    used: record?.duplicatesCount ?? 0,
  });
  // Reactions made here show at once (the lists are patched separately).
  const [counts, setCounts] = useState<DesignCounts>(() => countsOf(cloud));
  const usedReportedRef = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<DesignFormHandle>(null);
  const formPaneRef = useRef<HTMLDivElement>(null);
  /** Where the form was when the list took its place. */
  const formTopRef = useRef<number | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  // A phone's keyboard takes the footer's place and most of the picture's.
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const holdScroller = useCallback((node: HTMLDivElement | null) => {
    topRef.current = node;
    setScroller(node);
  }, []);
  const typing = useKeyboardRoom(scroller, !wide);

  // Back in the form: where it was, with the focus on what opened the list.
  useLayoutEffect(() => {
    if (isAllOpen || formTopRef.current === null) return;
    const pane = wide ? formPaneRef.current : topRef.current;

    pane?.scrollTo({ top: formTopRef.current });
    pane
      ?.querySelector<HTMLElement>('[data-field="all"] button')
      ?.focus({ preventScroll: true });
    formTopRef.current = null;
  }, [isAllOpen, wide]);

  // The field being typed in stays between the picture and the keyboard.
  useEffect(() => {
    if (!typing) return;
    topRef.current
      ?.querySelector(':focus')
      ?.closest('[data-field]')
      ?.scrollIntoView({ block: 'center' });
  }, [typing, focusedField]);

  useEffect(() => {
    setValues(new Map());
    setPicked(null);
    setSlotEntries(null);
    own?.reset();
    pagePhotos.clear();
    setResult({ kind: 'idle' });
    setCounts(countsOf(cloud));
    usedReportedRef.current = false;
    // Another design opened in place ("More by"): start at its top.
    topRef.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  const generate = useCallback(
    async (engine?: ExportEngine) => {
      const node = nodeRef.current;

      if (!node || busyRef.current) return;
      if (engine) engineRef.current = engine;
      busyRef.current = true;
      setResult({ kind: 'busy' });
      const width = design.canvas.autoSize
        ? measuredRef.current?.width ?? node.offsetWidth
        : design.canvas.width;
      const height = design.canvas.autoSize
        ? measuredRef.current?.height ?? node.offsetHeight
        : design.canvas.height;

      try {
        await ensure();
        const out = await exportNode(node, {
          width,
          height,
          scale: SCALE,
          format: 'png',
          engine: engineRef.current,
        });

        setResult({
          kind: 'done',
          dataUrl: out.dataUrl,
          width: out.width,
          height: out.height,
        });
        markUsedRef.current();
      } catch (err) {
        console.error('Template export failed', err);
        setResult({ kind: 'failed' });
      } finally {
        busyRef.current = false;
      }
    },
    [design.canvas, ensure],
  );

  // A finished picture of something else than what's shown now goes away.
  useEffect(() => {
    setResult((prev) => (prev.kind === 'busy' ? prev : { kind: 'idle' }));
  }, [design]);

  // Bring the fresh result (image + download actions) into view — once the
  // image has decoded, so the scroll height already includes it.
  useEffect(() => {
    if (result.kind !== 'done') return undefined;
    const section = resultRef.current;
    const img = section?.querySelector('img');

    if (!section) return undefined;
    const scroll = () =>
      section.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

    if (img && !img.complete) {
      img.addEventListener('load', scroll, { once: true });

      return () => img.removeEventListener('load', scroll);
    }
    scroll();

    return undefined;
  }, [result]);

  const messages: ImageActionMessages = useMemo(
    () => ({
      downloaded: (name) => tx('toast.downloaded', { name }),
      saved: (folder) => tc('savedTo', { folder }),
      copied: tx('toast.copied'),
      copyFailed: tx('toast.copyFailed'),
      shareUnsupported: tx('toast.shareUnsupported'),
      shareFailed: tx('toast.shareFailed'),
    }),
    [tx, tc],
  );
  const fileName = `${slugify(design.name || title)}.png`;

  const origin = originOf(request.design);
  const ownCloud = !!cloud && !!user && cloud.userId === user._id;

  /**
   * Someone else's design made into a picture or opened in the editor:
   * counted once per fan (the backend keeps the first time only).
   */
  function markUsed() {
    if (!cloud || ownCloud || !user || usedReportedRef.current) return;
    usedReportedRef.current = true;
    reportDuplicate(cloud._id, {
      onSuccess: (res) =>
        setCounts((c) => ({ ...c, used: res.duplicatesCount })),
    });
  }

  markUsedRef.current = markUsed;

  const openOther = (record: NonNullable<typeof cloud>) => {
    try {
      const other = parseDesign(record.design);

      leave(() =>
        openSheet({
          design: other,
          source: { kind: 'cloud', record },
          layer: request.layer,
        }),
      );
    } catch (err) {
      console.error('Unreadable design', err);
      toast.error(tg('toast.unreadable'));
    }
  };

  const seeAllByCreator = () => {
    if (!cloud?.creator) return;
    // Above a profile the profile is this creator's: show it, on Designs.
    if (request.layer === 'profile') onClose();
    openProfileContent(cloud.creator, 'designs');
  };

  const openInEditor = () => {
    const fieldNames = new Map(
      own ? fields.map((f) => [f.elementId, f.name]) : [],
    );
    // Texts keep the size they're shown at, and colours what they show.
    const shown = asShown(design, {
      colors: colorsRef.current,
      first: firstRef.current,
      sizes: sizesRef.current,
    });
    const fitted: Design = {
      ...shown,
      elements: mapElements(shown.elements, (given) => {
        const size = fitsRef.current.get(given.id);
        // What the form calls it, for the layers and a copy's own form.
        const name = given.name ?? fieldNames.get(given.id);
        const el = name ? { ...given, name } : given;

        return el.type === 'text' &&
          !el.fit &&
          size !== undefined &&
          el.text !== textFit.saved.get(el.id)
          ? { ...el, fontSize: size }
          : el;
      }),
    };
    // Your own published design: a local copy that still points at the
    // cloud record, so Publish updates it. Anyone else's: a remix.
    const editable: Design = ownCloud
      ? { ...fitted, id: newElementId('design'), name: cloud!.name }
      : {
          ...fitted,
          id: newElementId('design'),
          name: cloud ? cloud.name : design.name,
          templateFields: undefined,
          // Ours say what they fill; a fan's is worked out again.
          country: design.madeFrom ? copiedCountry(design) : undefined,
          fieldsFinal: undefined,
          remixedFrom: cloud
            ? {
                designId: cloud._id,
                name: cloud.name,
                username: cloud.creator?.username,
              }
            : design.remixedFrom,
        };

    markUsed();
    onClose();
    openEditor({
      design: editable,
      draftId: null,
      cloudId: ownCloud ? cloud!._id : null,
    });
  };

  // Back to the place it was opened from; a link opens on Community.
  const backTab = galleryOpen ? galleryTab : 'community';
  const backToGallery = () =>
    leave(() => {
      onClose();
      setGalleryOpen(true, backTab);
    });

  const backLabel =
    backTab === 'community' ? tl('community') : tl(`library.${backTab}`);
  const by = cloud?.creator?.name || cloud?.creator?.username;
  const header = (
    <div className="gfx-page-h">
      {request.layer !== 'profile' &&
        (phone ? (
          <IconButton label={backLabel} onClick={backToGallery}>
            <ChevronLeft className="size-[20px]" />
          </IconButton>
        ) : (
          <button type="button" className="gfx-back" onClick={backToGallery}>
            <ChevronLeft className="size-4" />
            {backLabel}
          </button>
        ))}
      <div className="gfx-page-t">
        <h2>{title}</h2>
        {/* Ours say who made them below; a phone's header has no room. */}
        {source.kind === 'own' && phone ? null : !cloud ? (
          <span className="gfx-chip gfx-chip--built">
            <Sparkles className="size-[13px]" />
            {tg('builtIn')}
          </span>
        ) : (
          !wide && by && <p>{tp('by', { name: by })}</p>
        )}
      </div>
      <IconButton label={t('close')} onClick={() => leave(onClose)}>
        <X className="size-[18px]" />
      </IconButton>
    </div>
  );

  const resultCard =
    result.kind === 'failed' ? (
      <section className="gfx-res gfx-res--err" role="alert">
        <span className="gfx-dlg-ic is-warn">
          <AlertTriangle className="size-5" />
        </span>
        <div className="gfx-res-err-t">
          <b>{tx('failed.title')}</b>
          <span>{tx('failed.body')}</span>
        </div>
        <div className="gfx-dlg-row">
          <Button
            variant="surface"
            size="md"
            Icon={<RotateCcw className="size-4" />}
            onClick={() => generate()}
          >
            {tx('failed.tryAgain')}
          </Button>
          <Button
            variant="surface"
            size="md"
            Icon={<Wand2 className="size-4" />}
            onClick={() =>
              generate(
                engineRef.current === 'snapdom' ? 'html-to-image' : 'snapdom',
              )
            }
          >
            {tx('failed.otherEngine')}
          </Button>
        </div>
      </section>
    ) : result.kind === 'busy' ? (
      <section className="gfx-res gfx-res--busy" aria-busy="true">
        <span className="gfx-spin" />
        <span>{tx('generating')}</span>
      </section>
    ) : result.kind === 'done' ? (
      <section className="gfx-res" ref={resultRef} aria-labelledby="gfx-res-h">
        <div className="gfx-res-h">
          <h3 id="gfx-res-h">{t('result')}</h3>
          <span className="gfx-chip">
            {result.width} × {result.height} · PNG · {SCALE}×
          </span>
        </div>
        <div className="gfx-res-img">
          <img src={result.dataUrl} alt={tx('generatedAlt')} />
        </div>
        {fellBack && <p className="gfx-page-dim">{to('pictureOffline')}</p>}
        <div className="gfx-res-a">
          <Button
            variant="cta"
            size="lg"
            className="flex-1 justify-center"
            Icon={<Download className="size-[18px]" />}
            onClick={() => downloadImage(result.dataUrl, fileName, messages)}
          >
            {tx('downloadImage')}
          </Button>
          <Button
            variant="surface"
            size="lg"
            title={tx('share')}
            Icon={<Share2 className="size-[18px]" />}
            onClick={() =>
              shareImage(result.dataUrl, fileName, title, messages)
            }
          />
          {/* The apps' share sheet already offers Copy. */}
          {!IS_NATIVE_APP && (
            <Button
              variant="surface"
              size="lg"
              title={tx('copyImage')}
              Icon={<Copy className="size-[18px]" />}
              onClick={() => copyImage(result.dataUrl, messages)}
            />
          )}
        </div>
      </section>
    ) : null;

  const targets = useMemo(
    () =>
      pictureTargets(design, fields, country, slots, {
        country: tp('country'),
        flag: tp('flag'),
        photo: tp('photo'),
        text: tp('text'),
      }),
    [design, fields, country, slots, tp],
  );
  const inaccessible = (
    <InaccessibleNote
      onManual={() =>
        setField(
          'data',
          base.data.source === 'manual'
            ? base.data
            : { source: 'manual', rows: [] },
        )
      }
    />
  );
  const picture = (
    <TextFitContext.Provider value={textFit}>
      <ShrinkFitContext.Provider value={keepSize}>
        <DesignPicture
          design={all.drawn?.design ?? design}
          isSmall={isAllOpen && (!wide || all.view === 'pictures')}
          onColors={keepColors}
          nodeRef={nodeRef}
          frame={wide ? 'stage' : 'band'}
          scroller={scroller}
          typing={typing}
          layer={(zoom) =>
            isAllOpen ? (
              all.cover && (
                <img className="gfx-all-cover" src={all.cover} alt="" />
              )
            ) : (
              <PictureTargets
                nodeRef={nodeRef}
                zoom={zoom}
                targets={targets}
                focused={focusedField}
                onPress={(field) => formRef.current?.focusField(field)}
              />
            )
          }
          onMeasured={(size) => {
            measuredRef.current = size;
          }}
        />
      </ShrinkFitContext.Provider>
    </TextFitContext.Provider>
  );
  const caption = (
    <p className="gfx-page-dim">
      {design.canvas.autoSize
        ? t('sizedToTable')
        : `${design.canvas.width} × ${design.canvas.height}`}
      {', '}
      {t('theme', { name: themeName })}
      <LiveDataNote design={design} />
    </p>
  );
  const post = cloud ? (
    <DesignPost
      key={cloud._id}
      record={cloud}
      own={ownCloud}
      origin={
        origin && {
          name: to(`name.${origin.id}`),
          onOpen: () =>
            leave(() =>
              openSheet({
                // Built again for its own page; the id is what tells them
                // apart.
                design: { ...request.design, id: newElementId('design') },
                source: { kind: 'own', id: origin.id },
                layer: request.layer,
              }),
            ),
        }
      }
      signedIn={!!user}
      counts={counts}
      onCounts={(patch) => setCounts((c) => ({ ...c, ...patch }))}
      onUnpublished={onClose}
    />
  ) : source.kind === 'builtin' ? (
    <p className="gfx-post-desc">
      {tg(`templates.${source.templateId}.description`)}
    </p>
  ) : source.kind === 'own' ? (
    <p className="gfx-post-desc">{to('madeBy')}</p>
  ) : null;
  const more = cloud && !ownCloud && (
    <MoreByCreator
      record={cloud}
      onOpen={openOther}
      onSeeAll={seeAllByCreator}
    />
  );
  const openAll = () => {
    formTopRef.current =
      (wide ? formPaneRef.current : topRef.current)?.scrollTop ?? 0;
    setFocusedField(null);
    all.open();
  };
  const fileOf = (row: AllRow) => pictureFile(row.name);
  const pictures = (
    <AllPictures
      all={all}
      saving={saving}
      isWide={wide}
      canvas={all.drawn?.design.canvas ?? design.canvas}
      onSaveOne={async (row) => {
        if (
          row.picture &&
          (await downloadImage(row.picture.blob, fileOf(row), messages))
        ) {
          saving.noteSaved(row);
        }
      }}
      onShareOne={(row) =>
        row.picture &&
        shareImage(row.picture.blob, fileOf(row), title, messages)
      }
    />
  );
  const list = (
    <AllList all={all} photos={rowPhotos} onFocusField={setFocusedField} />
  );
  const form = (fields.length > 0 || country || slots) && (
    <DesignForm
      // "More by" opens another design in place.
      key={request.design.id}
      fields={fields}
      base={base}
      design={design}
      fill={fill}
      country={
        country && all.isOffered
          ? {
              ...country,
              action: (
                <div data-field="all">
                  <Button
                    variant="surface"
                    size="md"
                    className="gfx-all-start"
                    Icon={<Images className="size-4" />}
                    onClick={openAll}
                  >
                    {ta('start', { count: all.startCount })}
                  </Button>
                </div>
              ),
            }
          : country
      }
      slots={slots}
      onField={setField}
      onClear={clearFields}
      listOption={own && <OwnListOption page={own} />}
      photos={pagePhotos}
      handleRef={formRef}
      onFocusField={setFocusedField}
      changed={values.size > 0 || !!picked || !!slotEntries || !!own?.isChanged}
      first={own && <OwnFirst page={own} />}
      last={own && <OwnLast page={own} />}
      onStartAgain={() => {
        own?.startAgain();
        pagePhotos.clear();
        setValues(new Map());
        setPicked(null);
        setSlotEntries(null);
      }}
    />
  );

  return (
    <Modal
      isOpen
      onClose={() => leave(onClose)}
      // Fills the viewport height (minus a gutter); the picture and the form
      // scroll between the header and the footer.
      containerClassName="!max-w-[1040px] 2cols:flex 2cols:flex-col 2cols:h-[calc(100dvh-48px)]"
      fullScreenOnPhone
      contentClassName="text-white !p-0 !overflow-hidden 2cols:flex-1 2cols:min-h-0 2cols:!h-auto 2cols:!max-h-none md:!max-h-none"
      overlayClassName={request.layer === 'profile' ? '!z-[1105]' : '!z-[1003]'}
      topContent={header}
      bottomContent={
        typing ? undefined : isAllOpen ? (
          <div className="gfx-page-foot">
            <AllFoot all={all} saving={saving} />
          </div>
        ) : (
          <div className="gfx-page-foot">
            {!phone && (
              <Button
                variant="surface"
                size="xl"
                Icon={<PencilLine className="size-4" />}
                onClick={() => leave(openInEditor)}
              >
                {t('openInEditor')}
              </Button>
            )}
            <Button
              variant="cta"
              size="xl"
              className="flex-1 justify-center"
              disabled={result.kind === 'busy'}
              Icon={
                result.kind === 'done' ? (
                  <RotateCcw className="size-[18px]" />
                ) : undefined
              }
              onClick={() => generate()}
            >
              {result.kind === 'done' ? t('generateAgain') : t('generate')}
            </Button>
            {phone && (
              <Button
                variant="surface"
                size="xl"
                title={t('openInEditor')}
                Icon={<PencilLine className="size-[18px]" />}
                onClick={() => leave(openInEditor)}
              />
            )}
          </div>
        )
      }
    >
      <DesignDataProvider binding={design.data}>
        <div className={`gfx-page gfx-gallery${wide ? ' is-wide' : ''}`}>
          {wide ? (
            <>
              <div className="gfx-page-pane narrow-scrollbar" ref={topRef}>
                {inaccessible}
                {picture}
                {all.view === 'pictures' ? (
                  pictures
                ) : (
                  <>
                    {caption}
                    {!isAllOpen && resultCard}
                    {post}
                    {more}
                  </>
                )}
              </div>
              <div
                ref={formPaneRef}
                className={`gfx-page-pane narrow-scrollbar${
                  all.status === 'idle' ? '' : ' is-still'
                }`}
                // While they're made, nothing may change what they're made of.
                inert={all.status !== 'idle'}
              >
                {isAllOpen ? list : form}
              </div>
            </>
          ) : (
            <div className="gfx-page-scroll" ref={holdScroller}>
              {picture}
              <div
                className={`gfx-page-body${
                  all.view === 'pictures' ? ' is-pictures' : ''
                }`}
              >
                {all.view === 'pictures' ? (
                  pictures
                ) : all.view === 'list' ? (
                  list
                ) : (
                  <>
                    {inaccessible}
                    {resultCard}
                    {form}
                    <div className="gfx-page-about">
                      {post}
                      {caption}
                    </div>
                    {more}
                  </>
                )}
              </div>
            </div>
          )}
          <span className="sr-only" aria-live="polite">
            {result.kind === 'done' ? tx('generated') : ''}
          </span>
          {isAllOpen && <AllNews all={all} />}
          <RowPhotoWindow photos={rowPhotos} />
          {question}
        </div>
      </DesignDataProvider>
    </Modal>
  );
};

export default TemplateSheet;
