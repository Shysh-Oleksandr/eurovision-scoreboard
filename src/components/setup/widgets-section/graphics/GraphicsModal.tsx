'use client';
import {
  AlertTriangle,
  Bookmark,
  Clock,
  Compass,
  Copy,
  Download,
  FilePlus,
  Filter,
  FolderInput,
  Globe,
  HardDrive,
  Link2,
  Lock,
  MoreHorizontal,
  PencilLine,
  Search,
  Sparkles,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import WidgetPager from '../WidgetPager';

import {
  DesignSortBy,
  useMyDesignsQuery,
  usePublicDesignsQuery,
  useSavedDesignsQuery,
} from '@/api/designs';
import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import BetaBadge from '@/components/common/BetaBadge';
import Button from '@/components/common/Button';
import FramedModal from '@/components/common/Modal/FramedModal';
import {
  CloudGrid,
  useCommunityActions,
} from '@/graphics/components/CloudDesignCards';
import DesignThumb from '@/graphics/components/DesignThumb';
import PromptDialog from '@/graphics/components/PromptDialog';
import { useTemplateContext } from '@/graphics/editor/useEditorContext';
import { Design, parseDesign } from '@/graphics/model/design';
import { SizeClass, sizeClassOf } from '@/graphics/model/presets';
import { newElementId } from '@/graphics/model/serialize';
import { DesignDataProvider } from '@/graphics/render/DesignDataContext';
import {
  GraphicsGalleryTab,
  useGraphicsStudioStore,
} from '@/graphics/state/graphicsStudioStore';
import {
  deleteDesignRecord,
  DesignRecord,
  listDesignsWithUnreadable,
  newRecordId,
  putDesignRecord,
  UnreadableRecord,
} from '@/graphics/storage/designsDb';
import { EDITOR_TEMPLATES, EditorTemplate } from '@/graphics/templates/editor';
import { saveFile } from '@/helpers/fileActions';
import { buildShareUrl } from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useDebounce } from '@/hooks/useDebounce';
import { useEffectOnce } from '@/hooks/useEffectOnce';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useFormatItemTime } from '@/hooks/useFormatItemTime';
import { queryView } from '@/hooks/useQueryView';
import { useConnectivityStatus } from '@/state/connectivityStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { CloudDesign } from '@/types/design';

import '@/graphics/editor/editor.css';

/** The libraries' places: your drafts, saved designs, starters + community. */
type GalleryTab = GraphicsGalleryTab;

/** My designs' toolbar: the note beside the buttons, else above them. */
const TOOLBAR_STEPS = [{ layout: 'row' }, { layout: 'stack' }] as const;

/** Stable reference so every thumbnail does not re-resolve its data. */
const LIVE_BINDING = { source: 'live' } as const;

type SortKey = 'newest' | 'used' | 'liked';
type SizeFilter = 'any' | SizeClass;

const SORT: Record<SortKey, DesignSortBy> = {
  newest: 'createdAt',
  used: 'duplicatesCount',
  liked: 'likes',
};
const SIZES: SizeFilter[] = [
  'any',
  'landscape',
  'portrait',
  'square',
  'story',
  'broadcast',
];

const sizeLabel = (design: Design, t: ReturnType<typeof useTranslations>) =>
  design.canvas.autoSize
    ? t('contentSized')
    : `${design.canvas.width} × ${design.canvas.height}`;

const designLink = (id: string) => buildShareUrl({ design: id });

/**
 * Download a draft as JSON (a cheap backup: drafts live in this browser).
 * `savedTo` builds the toast for a save to the device's shared storage.
 */
const exportDesignJson = (
  name: string,
  design: unknown,
  savedTo: (folder: string) => string,
) => {
  const payload = {
    format: 'douzepoints-design',
    version: 1,
    name,
    design,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });

  saveFile(
    blob,
    `${name.replace(/[^\w-]+/g, '-').toLowerCase()}.douze-design.json`,
  )
    .then((result) => {
      if (result.kind === 'saved') toast.success(savedTo(result.folder));
    })
    .catch((error) => console.error('Design export failed:', error));
};

/* ---------------- cards ---------------- */

const DesignCard: React.FC<{
  record: DesignRecord;
  /** The published copy, when the draft has one and it could be loaded. */
  cloud?: CloudDesign;
  onOpen: () => void;
  onDuplicate: () => void;
  onRename: () => void;
  onPublish: () => void;
  onToggleVisibility?: () => void;
  onExport: () => void;
  onDelete: () => void;
}> = ({
  record,
  cloud,
  onOpen,
  onDuplicate,
  onRename,
  onPublish,
  onToggleVisibility,
  onExport,
  onDelete,
}) => {
  const t = useTranslations('graphics.gallery');
  const formatTime = useFormatItemTime();
  const [menuOpen, setMenuOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const items: AnchoredMenuEntry[] = [
    {
      label: t('openInEditor'),
      icon: <PencilLine className="size-4" />,
      onClick: onOpen,
    },
    {
      label: t('duplicate'),
      icon: <Copy className="size-4" />,
      onClick: onDuplicate,
    },
    {
      label: t('rename'),
      icon: <PencilLine className="size-4" />,
      onClick: onRename,
    },
    {
      label: t('exportJson'),
      icon: <Download className="size-4" />,
      onClick: onExport,
    },
    'hr',
    {
      label: record.cloudId ? t('updatePublished') : t('publish'),
      icon: <Upload className="size-4" />,
      onClick: onPublish,
    },
    ...(cloud && onToggleVisibility
      ? [
          {
            label: cloud.isPublic ? t('makePrivate') : t('makePublic'),
            icon: cloud.isPublic ? (
              <Lock className="size-4" />
            ) : (
              <Globe className="size-4" />
            ),
            onClick: onToggleVisibility,
          },
        ]
      : []),
    ...(record.cloudId
      ? [
          {
            label: t('copyLink'),
            icon: <Link2 className="size-4" />,
            onClick: () => {
              navigator.clipboard.writeText(designLink(record.cloudId!));
              toast.success(t('toast.linkCopied'));
            },
          },
        ]
      : []),
    'hr',
    {
      label: t('delete'),
      icon: <Trash2 className="size-4" />,
      variant: 'danger',
      onClick: onDelete,
    },
  ];
  const { data } = record.design;
  const dataLabel =
    data.source === 'manual'
      ? `${t('manual')} · ${t('nRows', { count: data.rows.length })}`
      : data.source === 'contest'
      ? data.contestName || t('savedContest')
      : t('live');

  return (
    <article className="gfx-gcard is-mine">
      <button
        type="button"
        className="gfx-gthumb-btn"
        aria-label={`${t('openInEditor')}: ${record.name}`}
        onClick={onOpen}
      >
        <div className="gfx-gthumb">
          <DesignThumb design={record.design} width={252} height={150} />
        </div>
      </button>
      <div className="gfx-gbody">
        <div className="gfx-gtitle-row">
          <h3>{record.name}</h3>
          <button
            ref={anchorRef}
            type="button"
            className="gfx-iconbtn gfx-iconbtn--sm"
            aria-label={t('more')}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <MoreHorizontal className="size-[16px]" />
          </button>
          <AnchoredMenu
            open={menuOpen}
            anchor={anchorRef.current}
            onClose={() => setMenuOpen(false)}
            items={items}
            placement="bottom-end"
          />
        </div>
        <div className="gfx-gmeta">
          <span className="gfx-chip">{sizeLabel(record.design, t)}</span>
          <span className="gfx-chip gfx-chip--data">{dataLabel}</span>
          {record.cloudId &&
            (cloud ? (
              cloud.isPublic ? (
                <span className="gfx-chip gfx-chip--built">
                  <Globe className="size-[12px]" />
                  {t('public')}
                </span>
              ) : (
                <span className="gfx-chip">
                  <Lock className="size-[12px]" />
                  {t('private')}
                </span>
              )
            ) : (
              <span className="gfx-chip gfx-chip--built">
                <Globe className="size-[12px]" />
                {t('published')}
              </span>
            ))}
          <span className="gfx-gtime">
            <Clock className="size-3" />
            {formatTime(record.updatedAt)}
          </span>
        </div>
      </div>
    </article>
  );
};

/** A stored draft that no longer passes the schema: keep it visible. */
const UnreadableCard: React.FC<{
  record: UnreadableRecord;
  onExport: () => void;
  onDelete: () => void;
}> = ({ record, onExport, onDelete }) => {
  const t = useTranslations('graphics.gallery');

  return (
    <article className="gfx-gcard is-mine is-unreadable">
      <div className="gfx-gthumb gfx-gthumb--broken" aria-hidden="true">
        <AlertTriangle className="size-6" />
      </div>
      <div className="gfx-gbody">
        <div className="gfx-gtitle-row">
          <h3>{record.name}</h3>
        </div>
        <p className="gfx-gdesc">{t('unreadable.body')}</p>
        <p className="gfx-gdesc gfx-gdesc--mono" title={record.error}>
          {record.error.slice(0, 120)}
        </p>
        <div className="gfx-gact">
          <Button
            variant="surface"
            size="md"
            className="flex-1 justify-center"
            Icon={<Download className="size-4" />}
            onClick={onExport}
          >
            {t('exportJson')}
          </Button>
          <Button
            variant="surface"
            size="md"
            title={t('delete')}
            Icon={<Trash2 className="size-4" />}
            onClick={onDelete}
          />
        </div>
      </div>
    </article>
  );
};

/**
 * A built-in starter as a compact tile in the horizontal strip: thumbnail,
 * name, size and field count; the whole tile is the "Use" button, so the
 * community grid starts right below.
 */
const StarterTile: React.FC<{
  template: EditorTemplate;
  design: Design;
  onUse: () => void;
}> = ({ template, design, onUse }) => {
  const t = useTranslations('graphics.gallery');
  const n = design.templateFields?.length ?? 0;
  const name = t(`templates.${template.id}.name`);

  return (
    <button
      type="button"
      className="gfx-gtile"
      aria-label={`${t('use')}: ${name}`}
      title={t(`templates.${template.id}.description`)}
      onClick={onUse}
    >
      <span className="gfx-gthumb">
        <DesignThumb design={design} width={200} height={112} />
      </span>
      <span className="gfx-gtile-t">
        <b>{name}</b>
        <em>
          {sizeLabel(design, t)}
          {n > 0 ? ` · ${t('nFields', { count: n })}` : ''}
        </em>
      </span>
    </button>
  );
};

/**
 * My designs' toolbar: where drafts live, Import and New blank design.
 * Fitted: the note beside the buttons, else on a row above them.
 */
const MyDesignsToolbar: React.FC<{
  onImport: (file: File | undefined) => void;
  onNewBlank: () => void;
}> = ({ onImport, onNewBlank }) => {
  const t = useTranslations('graphics.gallery');
  const rowRef = useRef<HTMLDivElement>(null);
  const step = useFitStep(rowRef, TOOLBAR_STEPS);
  const importRef = useRef<HTMLInputElement>(null);

  return (
    <div
      ref={rowRef}
      className="gfx-gallery-head"
      {...fitStepAttributes(TOOLBAR_STEPS[step])}
    >
      <span className="gfx-gallery-sub">
        <HardDrive className="size-[13px]" />
        {t('keptInBrowser')}
      </span>
      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          onImport(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <Button
        variant="surface"
        size="md"
        className="gfx-gallery-act"
        title={t('importJson')}
        Icon={<FolderInput className="size-4" />}
        onClick={() => importRef.current?.click()}
      >
        {t('importJson')}
      </Button>
      <Button
        variant="surface"
        size="md"
        className="gfx-gallery-act"
        Icon={<FilePlus className="size-4" />}
        onClick={onNewBlank}
      >
        {t('newBlank')}
      </Button>
    </div>
  );
};

/* ---------------- modal ---------------- */

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onLoaded: () => void;
}

/**
 * Hub → Graphics (handoff §2). Yours: local drafts (with the published
 * copy's visibility) plus, signed in, the designs you published from another
 * browser. Community: built-in starters and every public design (search /
 * sort / size / content filters). Saved: your saved community designs. "Use"
 * and "Open" go through the design sheet.
 *
 * The libraries' frame (`FramedModal`): the title with the three places
 * beside it and ×; on phones the places sit in a bar at the bottom. Each
 * place scrolls on its own, mounts on its first visit and stays; the modal
 * keeps its tree after the first open, so it reopens where it was left
 * (the place, its filters, page and scroll).
 */
const GraphicsModal: React.FC<Props> = ({ isOpen, onClose, onLoaded }) => {
  const t = useTranslations('graphics.gallery');
  const tc = useTranslations('common');
  const tl = useTranslations();
  const savedTo = useCallback(
    (folder: string) => tc('savedTo', { folder }),
    [tc],
  );
  const tab = useGraphicsStudioStore((s) => s.galleryTab);
  const setOpen = useGraphicsStudioStore((s) => s.setGraphicsModalOpen);
  const setTab = useCallback(
    (next: GalleryTab) => setOpen(true, next),
    [setOpen],
  );
  const [records, setRecords] = useState<DesignRecord[] | null>(null);
  const [unreadable, setUnreadable] = useState<UnreadableRecord[]>([]);
  const [renaming, setRenaming] = useState<DesignRecord | null>(null);
  const openEditor = useGraphicsStudioStore((s) => s.openEditor);
  const openSheet = useGraphicsStudioStore((s) => s.openSheet);
  const editorOpen = useGraphicsStudioStore((s) => s.editorOpen);
  const draftsVersion = useGraphicsStudioStore((s) => s.draftsVersion);
  const bumpDrafts = useGraphicsStudioStore((s) => s.bumpDrafts);
  const user = useAuthStore((s) => s.user);
  const ctx = useTemplateContext();
  const { confirm } = useConfirmation();
  const cloudActions = useCommunityActions();

  const [search, setSearch] = useState('');
  const q = useDebounce(search, 350);
  const [sort, setSort] = useState<SortKey>('newest');
  const [size, setSize] = useState<SizeFilter>('any');
  const [wantScoreboard, setWantScoreboard] = useState(false);
  const [wantStats, setWantStats] = useState(false);
  const [page, setPage] = useState(1);
  const [savedPage, setSavedPage] = useState(1);

  useEffectOnce(onLoaded);

  const refresh = useCallback(async () => {
    const all = await listDesignsWithUnreadable();

    setRecords(all.records);
    setUnreadable(all.unreadable);
  }, []);

  useEffect(() => {
    if (isOpen) refresh();
  }, [isOpen, draftsVersion, editorOpen, refresh]);

  useEffect(() => {
    setPage(1);
  }, [q, sort, size, wantScoreboard, wantStats]);

  const filters = {
    search: q,
    sortBy: SORT[sort],
    sortOrder: 'desc' as const,
    sizeClass: size === 'any' ? undefined : size,
    hasScoreboard: wantScoreboard || undefined,
    hasStats: wantStats || undefined,
  };
  const community = usePublicDesignsQuery({
    ...filters,
    page,
    enabled: isOpen && tab === 'community',
  });
  // Everything you published (public and private): visibility badges on the
  // drafts, and the "Published by you" list for copies from another browser.
  const mine = useMyDesignsQuery({
    limit: 50,
    enabled: isOpen && !!user,
  });
  const saved = useSavedDesignsQuery({
    page: savedPage,
    enabled: isOpen && tab === 'saved' && !!user,
  });
  const tOffline = useTranslations('offline');
  const connectivity = useConnectivityStatus();
  const offline = connectivity !== 'online';
  const communityView = queryView(community, offline);
  const savedView = queryView(saved, offline);
  // The cloud lists need the API; local drafts and the editor don't.
  const offlineEmpty = (
    <div className="gfx-gempty" role="status">
      <span className="gfx-gempty-ic">
        <WifiOff className="size-5" />
      </span>
      <h3>
        {connectivity === 'unreachable'
          ? tOffline('unreachableTitle')
          : tOffline('title')}
      </h3>
      <p>{tOffline('body')}</p>
    </div>
  );

  const cloudById = useMemo(() => {
    const map = new Map<string, CloudDesign>();

    mine.data?.designs.forEach((d) => map.set(d._id, d));

    return map;
  }, [mine.data]);
  const cloudOnly = useMemo(() => {
    const local = new Set((records ?? []).map((r) => r.cloudId));

    return (mine.data?.designs ?? []).filter((d) => !local.has(d._id));
  }, [mine.data, records]);

  const starters = useMemo(
    () =>
      EDITOR_TEMPLATES.filter((tpl) => tpl.id !== 'blank' && !tpl.hidden)
        .map((tpl) => ({ tpl, design: tpl.build(ctx) }))
        .filter(({ tpl }) => {
          const cls = sizeClassOf(tpl.width, tpl.height, tpl.autoSize);

          if (size !== 'any' && cls !== size) return false;
          if (wantScoreboard && !tpl.tags.includes('scoreboard')) return false;
          if (wantStats && !tpl.tags.includes('stats')) return false;
          if (
            q &&
            !t(`templates.${tpl.id}.name`)
              .toLowerCase()
              .includes(q.toLowerCase())
          ) {
            return false;
          }

          return true;
        }),
    [ctx, size, wantScoreboard, wantStats, q, t],
  );

  const newBlank = () =>
    openEditor({ design: EDITOR_TEMPLATES[0].build(ctx), draftId: null });

  const startBuiltIn = ({
    tpl,
    design,
  }: {
    tpl: EditorTemplate;
    design: Design;
  }) => openSheet({ design, source: { kind: 'builtin', templateId: tpl.id } });

  const startCloud = (record: CloudDesign) => {
    try {
      openSheet({
        design: parseDesign(record.design),
        source: { kind: 'cloud', record },
      });
    } catch (err) {
      console.error('Unreadable design', err);
      toast.error(t('toast.unreadable'));
    }
  };

  const duplicate = async (record: DesignRecord) => {
    const now = Date.now();

    await putDesignRecord({
      id: newRecordId('d'),
      name: `${record.name} copy`,
      createdAt: now,
      updatedAt: now,
      design: {
        ...record.design,
        id: newElementId('design'),
        name: `${record.name} copy`,
      },
    });
    bumpDrafts();
    toast.success(t('toast.duplicated'));
  };

  const rename = async (record: DesignRecord, name: string) => {
    if (name === record.name) return;
    await putDesignRecord({
      ...record,
      name,
      updatedAt: Date.now(),
      design: { ...record.design, name },
    });
    bumpDrafts();
  };

  const removeUnreadable = (record: UnreadableRecord) =>
    confirm({
      key: 'delete-graphics-design',
      title: t('deleteTitle', { name: record.name }),
      description: t('deleteBody'),
      type: 'danger',
      confirmText: tl('common.delete'),
      cancelText: tl('confirm.keep'),
      onConfirm: async () => {
        await deleteDesignRecord(record.id);
        bumpDrafts();
        toast.success(t('toast.deleted'));
      },
    });

  /** Import a `.douze-design.json` (or a bare design document). */
  const importJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      const raw = json?.format === 'douzepoints-design' ? json.design : json;
      const design = parseDesign({
        ...raw,
        id: newElementId('design'),
        name: raw?.name || json?.name || file.name.replace(/\.[^.]+$/, ''),
      });
      const now = Date.now();

      await putDesignRecord({
        id: newRecordId('d'),
        name: design.name,
        createdAt: now,
        updatedAt: now,
        design,
      });
      bumpDrafts();
      toast.success(t('toast.imported', { name: design.name }));
    } catch (err) {
      console.error('Design import failed', err);
      toast.error(t('toast.importFailed'));
    }
  };

  const remove = (record: DesignRecord) =>
    confirm({
      key: 'delete-graphics-design',
      title: t('deleteTitle', { name: record.name }),
      description: t('deleteBody'),
      type: 'danger',
      confirmText: tl('common.delete'),
      cancelText: tl('confirm.keep'),
      onConfirm: async () => {
        await deleteDesignRecord(record.id);
        bumpDrafts();
        toast.success(t('toast.deleted'));
      },
    });

  const tabs = useMemo(
    () => [
      { value: 'yours' as const, label: tl('widgets.library.yours') },
      { value: 'saved' as const, label: tl('widgets.library.saved') },
      { value: 'community' as const, label: tl('widgets.community') },
    ],
    [tl],
  );

  const clearFilters = () => {
    setSearch('');
    setSort('newest');
    setSize('any');
    setWantScoreboard(false);
    setWantStats(false);
  };
  const filtered =
    !!q || size !== 'any' || wantScoreboard || wantStats || sort !== 'newest';

  const myDesigns = (
    <div className="gfx-gallery">
      <MyDesignsToolbar onImport={importJson} onNewBlank={newBlank} />
      {records &&
      records.length === 0 &&
      unreadable.length === 0 &&
      cloudOnly.length === 0 ? (
        <div className="gfx-gempty">
          <span className="gfx-gempty-ic">
            <Sparkles className="size-5" />
          </span>
          <h3>{t('empty.title')}</h3>
          <p>{t('empty.body')}</p>
          <div className="gfx-gempty-a">
            <Button
              variant="cta"
              size="md"
              Icon={<Compass className="size-4" />}
              onClick={() => setTab('community')}
            >
              {tl('widgets.library.browseCommunity')}
            </Button>
            <Button variant="surface" size="md" onClick={newBlank}>
              {t('newBlank')}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {((records && records.length > 0) || unreadable.length > 0) && (
            <div className="gfx-ggrid">
              {(records ?? []).map((record) => {
                const cloud = record.cloudId
                  ? cloudById.get(record.cloudId)
                  : undefined;

                return (
                  <DesignCard
                    key={record.id}
                    record={record}
                    cloud={cloud}
                    onOpen={() =>
                      openEditor({
                        design: record.design,
                        draftId: record.id,
                        cloudId: record.cloudId ?? null,
                      })
                    }
                    onDuplicate={() => duplicate(record)}
                    onRename={() => setRenaming(record)}
                    onExport={() =>
                      exportDesignJson(record.name, record.design, savedTo)
                    }
                    onPublish={() =>
                      openEditor({
                        design: record.design,
                        draftId: record.id,
                        cloudId: record.cloudId ?? null,
                        publish: true,
                      })
                    }
                    onToggleVisibility={
                      cloud
                        ? () => cloudActions.toggleVisibility(cloud)
                        : undefined
                    }
                    onDelete={() => remove(record)}
                  />
                );
              })}
              {unreadable.map((record) => (
                <UnreadableCard
                  key={record.id}
                  record={record}
                  onExport={() =>
                    exportDesignJson(record.name, record.raw, savedTo)
                  }
                  onDelete={() => removeUnreadable(record)}
                />
              ))}
            </div>
          )}
          {cloudOnly.length > 0 && (
            <div className="gfx-gsec">
              <div className="gfx-gsec-h">
                <h3>{t('mine')}</h3>
                <span>{t('mineSub')}</span>
              </div>
              <CloudGrid designs={cloudOnly} onUse={startCloud} />
            </div>
          )}
        </>
      )}
    </div>
  );

  const chip = (
    key: string,
    on: boolean,
    label: string,
    onClick: () => void,
  ) => (
    <button
      key={key}
      type="button"
      className={`gfx-fchip${on ? ' is-on' : ''}`}
      aria-pressed={on}
      onClick={onClick}
    >
      {label}
    </button>
  );

  const exploreTab = (
    <div className="gfx-gallery">
      <label className="gfx-csearch is-lg">
        <Search className="size-4" />
        <input
          className="gfx-input"
          value={search}
          placeholder={t('searchDesigns')}
          aria-label={t('searchDesigns')}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="gfx-fchips">
        <Filter className="size-[15px] gfx-fchips-ic" />
        {(['newest', 'used', 'liked'] as SortKey[]).map((k) =>
          chip(`sort-${k}`, sort === k, t(`sort.${k}`), () => setSort(k)),
        )}
        <span className="gfx-fchips-sep" />
        {SIZES.map((k) =>
          chip(`size-${k}`, size === k, t(`sizes.${k}`), () => setSize(k)),
        )}
        <span className="gfx-fchips-sep" />
        {chip('sb', wantScoreboard, t('hasScoreboard'), () =>
          setWantScoreboard((v) => !v),
        )}
        {chip('st', wantStats, t('hasStats'), () => setWantStats((v) => !v))}
      </div>

      {starters.length > 0 && (
        <div className="gfx-gsec">
          <div className="gfx-gsec-h">
            <h3>{t('starters')}</h3>
            <span>{t('startersSub')}</span>
          </div>
          <div className="gfx-gstrip" role="list">
            {starters.map((item) => (
              <div role="listitem" key={item.tpl.id}>
                <StarterTile
                  template={item.tpl}
                  design={item.design}
                  onUse={() => startBuiltIn(item)}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="gfx-gsec">
        <div className="gfx-gsec-h">
          <h3>{t('community')}</h3>
          <span>
            {communityView === 'loading' || communityView === 'offline'
              ? '…'
              : `${t('foundN', { count: community.data?.total ?? 0 })} · ${t(
                  'communitySub',
                )}`}
          </span>
        </div>
        {communityView === 'loading' ? (
          <div className="text-center py-8">
            <span className="loader" />
          </div>
        ) : communityView === 'offline' ? (
          offlineEmpty
        ) : communityView === 'error' ? (
          <div className="gfx-gempty">
            <h3>{t('communityError.title')}</h3>
            <p>{t('communityError.body')}</p>
            <Button
              variant="surface"
              size="md"
              onClick={() => community.refetch()}
            >
              {t('retry')}
            </Button>
          </div>
        ) : community.data && community.data.designs.length > 0 ? (
          <>
            <CloudGrid designs={community.data.designs} onUse={startCloud} />
            {community.data.totalPages > 1 && (
              <WidgetPager
                page={page}
                totalPages={community.data.totalPages}
                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() =>
                  setPage((p) => Math.min(community.data!.totalPages, p + 1))
                }
              />
            )}
          </>
        ) : (
          <div className="gfx-gempty">
            <span className="gfx-gempty-ic">
              <Search className="size-5" />
            </span>
            <h3>{filtered ? t('noMatch.title') : t('noCommunity.title')}</h3>
            <p>{filtered ? t('noMatch.body') : t('noCommunity.body')}</p>
            {filtered && (
              <Button variant="surface" size="md" onClick={clearFilters}>
                {t('clearFilters')}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const savedTab = (
    <div className="gfx-gallery">
      {!user ? (
        <div className="gfx-gempty">
          <span className="gfx-gempty-ic">
            <Bookmark className="size-5" />
          </span>
          <h3>{t('savedSignIn.title')}</h3>
          <p>{t('savedSignIn.body')}</p>
        </div>
      ) : savedView === 'loading' ? (
        <div className="text-center py-8">
          <span className="loader" />
        </div>
      ) : savedView === 'offline' ? (
        offlineEmpty
      ) : saved.data && saved.data.designs.length > 0 ? (
        <>
          <CloudGrid designs={saved.data.designs} onUse={startCloud} />
          {saved.data.totalPages > 1 && (
            <WidgetPager
              page={savedPage}
              totalPages={saved.data.totalPages}
              onPrev={() => setSavedPage((p) => Math.max(1, p - 1))}
              onNext={() =>
                setSavedPage((p) => Math.min(saved.data!.totalPages, p + 1))
              }
            />
          )}
        </>
      ) : (
        <div className="gfx-gempty">
          <span className="gfx-gempty-ic">
            <Bookmark className="size-5" />
          </span>
          <h3>{t('nothingSaved.title')}</h3>
          <p>{t('nothingSaved.body')}</p>
          <Button
            variant="cta"
            size="md"
            Icon={<Compass className="size-4" />}
            onClick={() => setTab('community')}
          >
            {tl('widgets.library.browseCommunity')}
          </Button>
        </div>
      )}
    </div>
  );

  const panels: Record<GalleryTab, React.ReactNode> = {
    yours: (
      <>
        <PromptDialog
          open={!!renaming}
          title={t('renameTitle')}
          label={t('renamePrompt')}
          value={renaming?.name ?? ''}
          confirmLabel={t('rename')}
          onConfirm={(name) => renaming && rename(renaming, name)}
          onClose={() => setRenaming(null)}
        />
        {myDesigns}
      </>
    ),
    saved: savedTab,
    community: exploreTab,
  };

  return (
    <FramedModal
      isOpen={isOpen}
      onClose={onClose}
      keepMounted
      title={t('title')}
      titleEnd={<BetaBadge feedback />}
      tabs={{ items: tabs, value: tab, onChange: setTab, placement: 'bar' }}
      renderPanel={(value) => (
        <DesignDataProvider binding={LIVE_BINDING}>
          {panels[value]}
        </DesignDataProvider>
      )}
      panelResetKey={(value) =>
        value === 'community' ? page : value === 'saved' ? savedPage : undefined
      }
      widthClassName="2cols:!w-[min(100%,1040px)] 2cols:!max-w-[1040px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[740px] 2cols:!min-h-[440px]"
    />
  );
};

export default GraphicsModal;
