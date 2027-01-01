import {
  Design,
  DesignElement,
  ManualRow,
  TemplateField,
} from '../model/design';
import { DEFAULT_ELEMENT_NAMES, mapElements } from '../model/elements';
import { newElementId } from '../model/serialize';

import { buildResultsDesign } from './results';
import { buildStatsDesign } from './stats';

import { Country, StatsTableType } from '@/models';
import { DEFAULT_IMAGE_CUSTOMIZATION } from '@/state/generalStore';

/**
 * Built-in templates (handoff §2): plain functions of a small context so the
 * titles follow the loaded contest. Each declares the fields its template
 * sheet exposes (`templateFields`, see fields.ts); the gallery lists them
 * under "Built-in" next to the community ones.
 */

export interface TemplateContext {
  title: string;
  subtitle: string;
}

export type TemplateTag = 'scoreboard' | 'stats';

export interface EditorTemplate {
  id: string;
  /** Shown in the editor's Templates panel (replaces the canvas). */
  inEditor: boolean;
  width: number;
  height: number;
  /** Content-sized canvas (stats): width/height are minimums. */
  autoSize?: boolean;
  tags: TemplateTag[];
  build: (ctx: TemplateContext) => Design;
}

const BRANDING: DesignElement = {
  id: 'branding',
  name: 'Branding',
  type: 'branding',
  x: 490,
  y: 570,
  fontSize: 20,
  rotation: 0,
  opacity: 1,
  locked: false,
  hidden: false,
};

const field = (path: string, label: string): TemplateField => ({ path, label });

const blank = (): Design => ({
  id: newElementId('design'),
  name: 'Untitled design',
  version: 1,
  canvas: {
    width: 1200,
    height: 630,
    autoSize: false,
    background: [{ kind: 'theme-bg', opacity: 1 }],
  },
  data: { source: 'live' },
  elements: [{ ...BRANDING, id: newElementId('branding') }],
});

/** Give every element a display name so the layers list reads well. */
const named = (design: Design): Design => ({
  ...design,
  elements: mapElements(design.elements, (el) =>
    el.name
      ? el
      : {
          ...el,
          name:
            el.id === 'title'
              ? 'Title'
              : el.id === 'subtitle'
              ? 'Subtitle'
              : el.id === 'layout'
              ? 'Layout'
              : DEFAULT_ELEMENT_NAMES[el.type],
        },
  ),
});

/**
 * Results / running order starters: the scoreboard auto-fits (every row of
 * any stage shows, at any canvas size) and the layout keeps a margin above
 * the title and below the branding for when the rows fill the canvas.
 */
const fitToCanvas = (design: Design): Design => ({
  ...design,
  elements: mapElements(design.elements, (el) => {
    if (el.type === 'scoreboard') return { ...el, fit: 'auto' as const };
    if (el.type === 'stack' && el.id === 'layout') {
      return { ...el, paddingY: 36 };
    }

    return el;
  }),
});

const results = (ctx: TemplateContext): Design =>
  named({
    ...fitToCanvas(
      buildResultsDesign({
        settings: {
          ...DEFAULT_IMAGE_CUSTOMIZATION,
          title: ctx.title,
          subtitle: ctx.subtitle,
          layout: 3,
          itemSize: 'lg',
          horizontalPadding: 72,
          verticalPadding: 16,
        },
        showPoints: true,
        showSongs: false,
        statusMode: 'live',
        dataSource: 'live',
      }),
    ),
    id: newElementId('design'),
    name: 'Results',
    templateFields: [
      field('el.title.text', 'Title'),
      field('el.subtitle.text', 'Subtitle'),
      field('canvas.size', 'Size'),
    ],
  });

const runningOrder = (ctx: TemplateContext): Design => {
  const base = buildResultsDesign({
    settings: {
      ...DEFAULT_IMAGE_CUSTOMIZATION,
      title: ctx.title,
      subtitle: `${ctx.subtitle} · Running order`,
      layout: 2,
      itemSize: 'md',
      horizontalPadding: 150,
      verticalPadding: 16,
    },
    showPoints: false,
    // The running order card: each entry's artist and song, when it has one.
    showSongs: true,
    statusMode: 'uniform',
    dataSource: 'live',
  });

  const fitted = fitToCanvas(base);

  return named({
    ...fitted,
    id: newElementId('design'),
    name: 'Running order',
    elements: mapElements(fitted.elements, (el) =>
      el.type === 'scoreboard' ? { ...el, rowOrder: 'runningOrder' } : el,
    ),
    templateFields: [
      field('el.title.text', 'Title'),
      field('el.subtitle.text', 'Subtitle'),
      field('canvas.size', 'Size'),
    ],
  });
};

const stats = (ctx: TemplateContext): Design => {
  const base = buildStatsDesign({
    title: ctx.title,
    subtitle: ctx.subtitle,
    table: StatsTableType.BREAKDOWN,
    showBackgroundImage: true,
    measuredWidth: 1000,
  });

  return named({
    ...base,
    id: newElementId('design'),
    name: 'Stats',
    data: { source: 'live' },
    templateFields: [
      field('el.title.text', 'Title'),
      field('el.stats.table', 'Table'),
      field('canvas.bgOpacity', 'Background opacity'),
    ],
  });
};

export const EDITOR_TEMPLATES: EditorTemplate[] = [
  {
    id: 'blank',
    inEditor: true,
    width: 1200,
    height: 630,
    tags: [],
    build: blank,
  },
  {
    id: 'results',
    inEditor: true,
    width: 1200,
    height: 630,
    tags: ['scoreboard'],
    build: results,
  },
  {
    id: 'runningOrder',
    inEditor: true,
    width: 1200,
    height: 630,
    tags: ['scoreboard'],
    build: runningOrder,
  },
  {
    id: 'stats',
    inEditor: true,
    width: 1000,
    height: 600,
    autoSize: true,
    tags: ['stats'],
    build: stats,
  },
];

export const getEditorTemplate = (id: string): EditorTemplate =>
  EDITOR_TEMPLATES.find((t) => t.id === id) ?? EDITOR_TEMPLATES[0];

/* ------------------------------------------------------------------ */
/* "Open in editor" from the share modals                              */
/* ------------------------------------------------------------------ */

const countriesToManualRows = (countries: Country[]): ManualRow[] =>
  countries.map((c) => ({
    code: c.code,
    name: c.name,
    points: c.points ?? 0,
    juryPoints: c.juryPoints,
    televotePoints: c.televotePoints,
    flag: c.flag,
  }));

/**
 * Turn a share-modal design (which may bind to rows handed in by the caller)
 * into a self-contained, editable document: `provided` rows become a manual
 * list (or the live stage named by `liveStageId`, for stats designs whose
 * tables the editor computes itself), every element gets a name, and the
 * document gets a fresh id.
 */
export function toEditableDesign(
  design: Design,
  options: {
    name: string;
    providedCountries?: Country[];
    liveStageId?: string | null;
  },
): Design {
  const data: Design['data'] =
    design.data.source === 'provided'
      ? options.liveStageId !== undefined
        ? { source: 'live', stageId: options.liveStageId ?? undefined }
        : {
            source: 'manual',
            rows: countriesToManualRows(options.providedCountries ?? []),
          }
      : design.data;

  return named({
    ...design,
    id: newElementId('design'),
    name: options.name,
    data,
    templateFields: undefined,
  });
}
