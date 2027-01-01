'use client';
import {
  Copy,
  Download,
  FolderInput,
  Globe,
  Link2,
  Lock,
  PanelsTopLeft,
  PencilLine,
  Share2,
  TextCursorInput,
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

import {
  LibraryEmpty,
  LibraryLink,
  LibraryListHeader,
} from '../library/LibraryLayout';
import LibrarySearchField from '../library/LibrarySearchField';

import { exportDesignFile, importDesignFile } from './designFiles';
import RenameDesignDialog from './RenameDesignDialog';
import StarterStrip from './StarterStrip';
import { useOpenCloudDesign } from './useOpenCloudDesign';

import { useMyDesignsQuery } from '@/api/designs';
import type { AnchoredMenuEntry } from '@/components/common/AnchoredMenu';
import { useHandleShare } from '@/components/setup/hooks/useHandleShare';
import {
  cloudPicture,
  useCommunityActions,
} from '@/graphics/components/CloudDesignCards';
import DesignGrid, { DesignTileItem } from '@/graphics/components/DesignGrid';
import { newElementId } from '@/graphics/model/serialize';
import { useGraphicsStudioStore } from '@/graphics/state/graphicsStudioStore';
import {
  deleteDesignRecord,
  DesignRecord,
  listDesignsWithUnreadable,
  newRecordId,
  putDesignRecord,
  UnreadableRecord,
} from '@/graphics/storage/designsDb';
import { buildShareUrl } from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useFormatItemTime } from '@/hooks/useFormatItemTime';
import { useAuthStore } from '@/state/useAuthStore';
import type { CloudDesign } from '@/types/design';

/** The API's page limit; an account holds at most two of them. */
const CLOUD_PAGE = 50;
/** Fewer designs than this are found at a glance. */
const SEARCH_FROM = 7;

/** Everything you published, public and private. */
const useMyCloudDesigns = (enabled: boolean) => {
  const first = useMyDesignsQuery({ limit: CLOUD_PAGE, enabled });
  const hasMore = (first.data?.totalPages ?? 0) > 1;
  const second = useMyDesignsQuery({
    limit: CLOUD_PAGE,
    page: 2,
    enabled: enabled && hasMore,
  });

  return useMemo(
    () => ({
      designs: [
        ...(first.data?.designs ?? []),
        ...((hasMore && second.data?.designs) || []),
      ],
      /** All of them are here: a draft that isn't among them isn't online. */
      complete: !!first.data && (!hasMore || !!second.data),
    }),
    [first.data, hasMore, second.data],
  );
};

/** Under your own design: who sees it and when it last changed. */
const OwnLine: React.FC<{
  visibility?: 'public' | 'private' | 'published';
  onlineOnly?: boolean;
  time?: string;
}> = ({ visibility, onlineOnly, time }) => {
  const t = useTranslations('graphics.gallery');
  const VisibilityIcon = visibility === 'private' ? Lock : Globe;

  return (
    <span className="gfx-tile-facts">
      {visibility && (
        <span>
          <VisibilityIcon className="size-[12px]" aria-hidden="true" />
          {t(visibility)}
        </span>
      )}
      {onlineOnly && <span>{t('onlineOnly')}</span>}
      {time && <span>{time}</span>}
    </span>
  );
};

interface YourDesignsProps {
  isOpen: boolean;
}

/**
 * Graphics' Yours: a row to start a new design, then every design of yours
 * in one list, newest first: drafts on this device (some with a published
 * copy) and the ones published from another device.
 */
const YourDesigns: React.FC<YourDesignsProps> = ({ isOpen }) => {
  const t = useTranslations('graphics.gallery');
  const tl = useTranslations();
  const formatTime = useFormatItemTime();
  const handleShare = useHandleShare();
  const { confirm } = useConfirmation();
  const openCloudDesign = useOpenCloudDesign();
  const cloudActions = useCommunityActions();
  const openEditor = useGraphicsStudioStore((s) => s.openEditor);
  const editorOpen = useGraphicsStudioStore((s) => s.editorOpen);
  const draftsVersion = useGraphicsStudioStore((s) => s.draftsVersion);
  const bumpDrafts = useGraphicsStudioStore((s) => s.bumpDrafts);
  const user = useAuthStore((s) => s.user);
  const [stored, setStored] = useState<{
    records: DesignRecord[];
    unreadable: UnreadableRecord[];
  } | null>(null);
  const [renaming, setRenaming] = useState<DesignRecord | null>(null);
  const [search, setSearch] = useState('');
  const importRef = useRef<HTMLInputElement>(null);
  const cloud = useMyCloudDesigns(isOpen && !!user);

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;

    listDesignsWithUnreadable().then((all) => {
      if (!cancelled) setStored(all);
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, draftsVersion, editorOpen]);

  const exportFile = useCallback(
    (name: string, design: unknown) =>
      exportDesignFile(name, design)
        .then((result) => {
          if (result.kind === 'saved') {
            toast.success(tl('common.savedTo', { folder: result.folder }));
          }
        })
        .catch((error) => {
          console.error('Design export failed:', error);
          toast.error(t('toast.failed'));
        }),
    [t, tl],
  );

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { name } = await importDesignFile(file);

      bumpDrafts();
      toast.success(t('toast.imported', { name }));
    } catch (err) {
      console.error('Design import failed', err);
      toast.error(t('toast.importFailed'));
    }
  };

  const duplicate = async (record: DesignRecord) => {
    const now = Date.now();
    const name = t('copyName', { name: record.name });

    await putDesignRecord({
      id: newRecordId('d'),
      name,
      createdAt: now,
      updatedAt: now,
      design: { ...record.design, id: newElementId('design'), name },
    });
    bumpDrafts();
    toast.success(t('toast.duplicated'));
  };

  const rename = async (record: DesignRecord, name: string) => {
    await putDesignRecord({
      ...record,
      name,
      updatedAt: Date.now(),
      design: { ...record.design, name },
    });
    bumpDrafts();
  };

  const remove = (record: { id: string; name: string }, isOnline: boolean) =>
    confirm({
      key: 'delete-graphics-design',
      title: t('deleteTitle', { name: record.name }),
      description: isOnline ? t('deleteBodyPublished') : t('deleteBody'),
      type: 'danger',
      confirmText: tl('common.delete'),
      cancelText: tl('confirm.keep'),
      onConfirm: async () => {
        await deleteDesignRecord(record.id);
        bumpDrafts();
        toast.success(t('toast.deleted'));
      },
    });

  /** What a published design's menu has, on this device or not. */
  const onlineEntries = (
    record: CloudDesign,
    onUnpublished?: () => void,
  ): AnchoredMenuEntry[] => [
    {
      label: t('share'),
      icon: <Share2 className="size-4" />,
      onClick: () => handleShare('design', record._id, record.name),
    },
    {
      label: t('copyLink'),
      icon: <Link2 className="size-4" />,
      onClick: () => {
        navigator.clipboard.writeText(buildShareUrl({ design: record._id }));
        toast.success(t('toast.linkCopied'));
      },
    },
    {
      label: record.isPublic ? t('makePrivate') : t('makePublic'),
      icon: record.isPublic ? (
        <Lock className="size-4" />
      ) : (
        <Globe className="size-4" />
      ),
      onClick: () => cloudActions.toggleVisibility(record),
    },
    {
      label: t('unpublish'),
      icon: <WifiOff className="size-4" />,
      onClick: () => cloudActions.unpublish(record, onUnpublished),
    },
  ];

  const draftItem = (
    record: DesignRecord,
    online: CloudDesign | undefined,
  ): DesignTileItem => {
    // Signed out or not loaded yet: all that's known is that it was published.
    const isOnline = !!record.cloudId && (!!online || !cloud.complete);
    const request = {
      design: record.design,
      draftId: record.id,
      cloudId: record.cloudId ?? null,
    };

    return {
      id: record.id,
      name: record.name,
      picture: { kind: 'design', design: record.design },
      ratio: record.design.canvas.width / record.design.canvas.height,
      line: (
        <OwnLine
          visibility={
            online
              ? online.isPublic
                ? 'public'
                : 'private'
              : isOnline
              ? 'published'
              : undefined
          }
          time={formatTime(record.updatedAt)}
        />
      ),
      onOpen: () => openEditor(request),
      menu: [
        {
          label: t('openInEditor'),
          icon: <PencilLine className="size-4" />,
          onClick: () => openEditor(request),
        },
        {
          label: t('rename'),
          icon: <TextCursorInput className="size-4" />,
          onClick: () => setRenaming(record),
        },
        {
          label: t('duplicate'),
          icon: <Copy className="size-4" />,
          onClick: () => duplicate(record),
        },
        {
          label: t('exportJson'),
          icon: <Download className="size-4" />,
          onClick: () => exportFile(record.name, record.design),
        },
        'hr',
        {
          label: isOnline ? t('updatePublished') : t('publish'),
          icon: <Upload className="size-4" />,
          onClick: () => openEditor({ ...request, publish: true }),
        },
        ...(online
          ? onlineEntries(online, async () => {
              await putDesignRecord({ ...record, cloudId: undefined });
              bumpDrafts();
            })
          : []),
        'hr',
        {
          label: tl('common.delete'),
          icon: <Trash2 className="size-4" />,
          variant: 'danger',
          onClick: () => remove(record, isOnline),
        },
      ],
    };
  };

  const onlineOnlyItem = (record: CloudDesign): DesignTileItem => ({
    id: record._id,
    name: record.name,
    picture: cloudPicture(record, t('unreadable.body')),
    ratio: record.canvasWidth / record.canvasHeight,
    line: (
      <OwnLine
        visibility={record.isPublic ? 'public' : 'private'}
        onlineOnly
        time={formatTime(record.updatedAt)}
      />
    ),
    onOpen: () => openCloudDesign(record),
    menu: [
      {
        label: t('open'),
        icon: <PanelsTopLeft className="size-4" />,
        onClick: () => openCloudDesign(record),
      },
      'hr',
      ...onlineEntries(record),
    ],
  });

  const unreadableItem = (record: UnreadableRecord): DesignTileItem => ({
    id: record.id,
    name: record.name,
    picture: { kind: 'broken', text: t('unreadable.body') },
    ratio: 1.6,
    line: <OwnLine time={formatTime(record.updatedAt)} />,
    menu: [
      {
        label: t('exportJson'),
        icon: <Download className="size-4" />,
        onClick: () => exportFile(record.name, record.raw),
      },
      'hr',
      {
        label: tl('common.delete'),
        icon: <Trash2 className="size-4" />,
        variant: 'danger',
        onClick: () => remove(record, false),
      },
    ],
  });

  const cloudById = new Map(cloud.designs.map((d) => [d._id, d]));
  const here = new Set(stored?.records.map((r) => r.cloudId));
  const all = stored
    ? [
        ...stored.records.map((record) => ({
          at: record.updatedAt,
          item: draftItem(
            record,
            record.cloudId ? cloudById.get(record.cloudId) : undefined,
          ),
        })),
        ...stored.unreadable.map((record) => ({
          at: record.updatedAt,
          item: unreadableItem(record),
        })),
        ...cloud.designs
          .filter((record) => !here.has(record._id))
          .map((record) => ({
            at: Date.parse(record.updatedAt),
            item: onlineOnlyItem(record),
          })),
      ]
        .sort((a, b) => b.at - a.at)
        .map(({ item }) => item)
    : [];
  const q = search.trim().toLowerCase();
  const shown = q
    ? all.filter((item) => item.name.toLowerCase().includes(q))
    : all;
  const openImport = () => importRef.current?.click();

  return (
    <>
      <StarterStrip
        isFirst={
          !!stored && all.length === 0 && (!user || (isOpen && cloud.complete))
        }
      />
      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          importFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {stored && all.length === 0 && (
        <LibraryEmpty
          message={t('noneYet')}
          action={{
            label: t('importJson'),
            icon: <FolderInput className="size-4" />,
            onClick: openImport,
          }}
        />
      )}
      {all.length > 0 && (
        <section className="pt-4">
          {(all.length >= SEARCH_FROM || search) && (
            <div className="flex">
              <LibrarySearchField
                value={search}
                onChange={setSearch}
                placeholder={t('searchYours')}
              />
            </div>
          )}
          <LibraryListHeader
            label={t('nDesigns', { count: shown.length })}
            trailing={
              <LibraryLink
                icon={<FolderInput className="size-[15px]" />}
                label={t('importJson')}
                onClick={openImport}
              />
            }
          />
          {shown.length > 0 ? (
            <>
              <DesignGrid items={shown} />
              <p className="gfx-kept-here">{t('keptHere')}</p>
            </>
          ) : (
            <LibraryEmpty
              message={t('noMatch')}
              action={{
                label: tl('widgets.library.clearSearch'),
                onClick: () => setSearch(''),
              }}
            />
          )}
        </section>
      )}
      <RenameDesignDialog
        record={renaming}
        onRename={rename}
        onClose={() => setRenaming(null)}
      />
    </>
  );
};

export default YourDesigns;
