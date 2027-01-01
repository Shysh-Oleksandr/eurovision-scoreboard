'use client';
import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { MissingAssetError, syncPublishedDesign } from '../cloud/publishDesign';
import { DesignDataProvider, useDesignData } from '../render/DesignDataContext';
import { OpenEditorRequest } from '../state/graphicsStudioStore';
import { sweepUnreferencedAssets } from '../storage/designsDb';

import {
  ContestAccessDialog,
  ExportDialog,
  SignInDialog,
  TooLargeDialog,
  UnsavedDialog,
} from './chrome/EditorDialogs';
import { EditorPanel, EditorRail } from './chrome/EditorRail';
import EditorTopBar from './chrome/EditorTopBar';
import ExportPopover from './chrome/ExportPopover';
import PublishDialog from './chrome/PublishDialog';
import EditorStage from './EditorStage';
import { useEditorStore } from './editorStore';
import Inspector from './inspector/Inspector';
import { PhoneBar, PhoneSheet, PhoneTopBar } from './phone/PhoneChrome';
import { toStored, useShownAsStore } from './shownAsStore';
import { useAutosave } from './useAutosave';
import { useEditorExport } from './useEditorExport';
import { useEditorKeyboard } from './useEditorKeyboard';
import { BoxMap } from './useElementBoxes';

import { toast } from '@/helpers/toast';
import { useBackHandler } from '@/hooks/useBackHandler';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useAuthStore } from '@/state/useAuthStore';
import { useCoversBackgroundVideo } from '@/theme/backgroundVideo/covers';

import './editor.css';

interface Props {
  request: OpenEditorRequest;
  onClose: () => void;
}

/**
 * The free-form editor (handoff direction A). Desktop ≥ 1024 px: top bar,
 * rail + panel, stage, inspector. Narrower: phone layout with a bottom bar
 * and a sheet. Rendered in a portal above every modal; the design node is
 * the same `DesignStage` the share modals export.
 */
const GraphicsEditor: React.FC<Props> = ({ request, onClose }) => {
  const t = useTranslations('graphics.editor');
  const compact = !useMediaQuery('(min-width: 1024px)');
  const designNodeRef = useRef<HTMLDivElement | null>(null);
  const exportAnchorRef = useRef<HTMLButtonElement | null>(null);
  const [boxes, setBoxes] = useState<BoxMap>(() => new Map());
  const [tooLarge, setTooLarge] = useState<{
    fileName: string;
    size: number;
  } | null>(null);
  const [unsavedOpen, setUnsavedOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [signIn, setSignIn] = useState<'publish' | 'cloud' | null>(null);
  const user = useAuthStore((s) => s.user);

  const load = useEditorStore((s) => s.load);
  const data = useEditorStore((s) => s.design.data);
  const setPanel = useEditorStore((s) => s.setPanel);
  const setSheet = useEditorStore((s) => s.setSheet);
  const setExport = useEditorStore((s) => s.setExport);
  const modalDepth = useEditorStore((s) => s.modalDepth);

  // Leaving the editor: forget the document (and its history) and drop
  // uploads no draft references any more.
  useEffect(
    () => () => {
      useEditorStore.getState().reset();
      useShownAsStore.getState().reset();
      void sweepUnreferencedAssets();
    },
    [],
  );

  useEffect(() => {
    load(
      request.design,
      request.draftId ?? null,
      request.selectId ?? null,
      request.cloudId ?? null,
    );
    if (request.selectId && compact) setSheet('inspector');
    if (request.publish) setPublishOpen(true);
    // The request identity is the open event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  // Publishing needs an account (handoff §9): signed out → sign-in dialog.
  const requestPublish = useCallback(() => {
    if (!user) {
      setSignIn('publish');

      return;
    }
    setExport({ open: false });
    setPublishOpen(true);
  }, [user, setExport]);

  const { save, saving } = useAutosave();

  /**
   * Published designs stay current: after an explicit save (and on close)
   * the cloud copy gets the new document and thumbnail, settings untouched.
   * Returns what happened so the caller can word its toast.
   */
  const syncingRef = useRef<Promise<unknown> | null>(null);
  const syncNow = useCallback(async (): Promise<
    'synced' | 'skipped' | 'failed'
  > => {
    const state = useEditorStore.getState();

    if (!state.cloudId || !state.cloudDirty || !user) return 'skipped';
    try {
      const record = await syncPublishedDesign({
        design: toStored(state.design),
        cloudId: state.cloudId,
        node: designNodeRef.current,
      });

      if (!record) {
        // Unpublished from the gallery meanwhile: forget the id.
        state.setCloudId(null);
        state.markCloudSynced();
        toast.info(t('toast.cloudGone'));
        void save();

        return 'skipped';
      }
      // An edit made while it was uploading still has to go up.
      if (useEditorStore.getState().design === state.design) {
        state.markCloudSynced();
      }

      return 'synced';
    } catch (err: any) {
      console.error('Cloud sync failed', err);
      toast.error(
        err instanceof MissingAssetError
          ? t('toast.cloudUpdateFailed')
          : err?.response?.data?.message || t('toast.cloudUpdateFailed'),
      );

      return 'failed';
    }
  }, [user, save, t]);
  // Save, then ×: the second sync waits, and has nothing left to do.
  const syncCloud = useCallback(async () => {
    // eslint-disable-next-line no-await-in-loop
    while (syncingRef.current) await syncingRef.current;
    const mine = syncNow();

    syncingRef.current = mine;
    try {
      return await mine;
    } finally {
      if (syncingRef.current === mine) syncingRef.current = null;
    }
  }, [syncNow]);

  // Closing the tab with unsaved changes asks the browser's own confirm.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!useEditorStore.getState().dirty) return;
      e.preventDefault();
      // Legacy browsers need a value to show the prompt.
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', onBeforeUnload);

    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);
  const {
    status: exportStatus,
    run: runExport,
    retryOtherEngine,
    close: closeExport,
    download,
    share,
    copy,
  } = useEditorExport(designNodeRef);
  const pendingRef = useRef<'download' | 'share' | 'copy' | null>(null);

  useEffect(() => {
    if (exportStatus.kind !== 'done' || !pendingRef.current) return;
    const action = pendingRef.current;
    const { result } = exportStatus;

    pendingRef.current = null;
    if (action === 'download') download(result);
    if (action === 'share') share(result);
    if (action === 'copy') copy(result);
  }, [exportStatus, download, share, copy]);

  const handleExport = useCallback(
    (then: 'download' | 'share' | 'copy') => {
      pendingRef.current = then;
      setExport({ open: false });
      useEditorStore.getState().clearSelection();
      runExport();
    },
    [runExport, setExport],
  );

  const handleSave = useCallback(async () => {
    const id = await save();

    if (!id) return;
    const synced = await syncCloud();

    toast.success(
      synced === 'synced' ? t('toast.savedAndSynced') : t('toast.saved'),
    );
  }, [save, syncCloud, t]);

  // Every edited design autosaves, so closing just flushes the last edit
  // (and the published copy). Only a failed save asks what to do with the
  // changes. Resolves whether the editor is closing.
  const closeOnce = useCallback(async (): Promise<boolean> => {
    const { dirty } = useEditorStore.getState();

    if (dirty) {
      const id = await save();

      if (!id) {
        setUnsavedOpen(true);

        return false;
      }
    }
    const synced = await syncCloud();

    if (synced === 'synced') toast.success(t('toast.cloudUpdated'));
    onClose();

    return true;
  }, [save, syncCloud, onClose, t]);
  // Closing uploads the published copy first, which takes a moment: a second
  // press on × joins the first instead of starting again.
  const closingRef = useRef<Promise<boolean> | null>(null);
  const requestClose = useCallback((): Promise<boolean> => {
    closingRef.current ??= closeOnce().finally(() => {
      closingRef.current = null;
    });

    return closingRef.current;
  }, [closeOnce]);
  const requestCloseRef = useRef(requestClose);

  requestCloseRef.current = requestClose;

  // The editor is a history entry (`?editor=1`): the browser's Back closes
  // it instead of leaving the site, and closing it from the UI pops the
  // entry again. A close that could not save re-pushes the entry.
  useEffect(() => {
    const pushEntry = () => {
      const url = new URL(window.location.href);

      url.searchParams.set('editor', '1');
      window.history.pushState({ gfxEditor: true }, '', url.toString());
    };
    const stale = new URL(window.location.href);

    if (stale.searchParams.has('editor')) {
      stale.searchParams.delete('editor');
      window.history.replaceState(window.history.state, '', stale.toString());
    }
    pushEntry();
    const onPop = () => {
      if (window.history.state?.gfxEditor) return;
      requestCloseRef.current().then((closing) => {
        if (!closing) pushEntry();
      });
    };

    window.addEventListener('popstate', onPop);

    return () => {
      window.removeEventListener('popstate', onPop);
      if (window.history.state?.gfxEditor) window.history.back();
    };
  }, []);

  const dialogOpen =
    exportStatus.kind !== 'idle' ||
    !!tooLarge ||
    unsavedOpen ||
    publishOpen ||
    !!signIn ||
    modalDepth > 0;

  // Escape never closes the editor itself (one press too many used to): it
  // only unwinds popover → panel → sheet → selection (useEditorKeyboard).
  useEditorKeyboard(!dialogOpen);

  // Android back unwinds like Escape, then leaves through the editor's
  // history entry (the popstate handler above saves and closes). Dialogs on
  // top register their own handlers and go first.
  useBackHandler(true, () => {
    const s = useEditorStore.getState();

    if (s.exportOpen) s.setExport({ open: false });
    else if (s.panel) s.setPanel(null);
    else if (s.sheet) s.setSheet(null);
    else if (s.selectedIds.length) s.clearSelection();
    else window.history.back();
  });

  // The editor fills the screen: the theme's background video waits.
  useCoversBackgroundVideo(true);

  const onBoxes = useCallback((next: BoxMap) => setBoxes(next), []);

  const content = (
    <div
      className={`gfx-editor${compact ? ' is-phone' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={t('aria')}
    >
      <DesignDataProvider binding={data}>
        {compact ? (
          <>
            <PhoneTopBar
              onClose={requestClose}
              onExport={() => handleExport('download')}
            />
            <EditorStage
              designNodeRef={designNodeRef}
              compact
              onBoxes={onBoxes}
            />
            <PhoneSheetGate
              boxes={boxes}
              onTooLarge={setTooLarge}
              onPublish={requestPublish}
            />
          </>
        ) : (
          <>
            <EditorTopBar
              onClose={requestClose}
              onSave={handleSave}
              onPublish={requestPublish}
              saving={saving}
              exportAnchorRef={exportAnchorRef}
            />
            <div className="gfx-main">
              <EditorRail />
              <EditorPanel />
              <div className="gfx-stage-wrap">
                <EditorStage
                  designNodeRef={designNodeRef}
                  compact={false}
                  onBoxes={onBoxes}
                />
                <ExportPopover
                  anchorRef={exportAnchorRef}
                  onExport={handleExport}
                />
              </div>
              <Inspector
                boxes={boxes}
                onTooLarge={setTooLarge}
                openDataPanel={() => setPanel('data')}
              />
            </div>
          </>
        )}
        <ContestAccessGate />
        <PublishDialog
          open={publishOpen}
          designNodeRef={designNodeRef}
          onClose={() => setPublishOpen(false)}
          onPublished={() => {
            // The cloud id is part of the draft record: persist it now.
            useEditorStore.getState().markCloudSynced();
            save();
          }}
        />
      </DesignDataProvider>

      <SignInDialog reason={signIn} onClose={() => setSignIn(null)} />
      <ExportDialog
        status={exportStatus}
        onClose={closeExport}
        onRetry={() => runExport()}
        onOtherEngine={retryOtherEngine}
        onDownload={download}
        onShare={share}
        onCopy={copy}
      />
      <TooLargeDialog
        info={tooLarge}
        onClose={() => setTooLarge(null)}
        onChooseAnother={() => {
          setTooLarge(null);
          setTimeout(
            () =>
              document
                .querySelector<HTMLInputElement>(
                  '.gfx-editor input[type="file"]',
                )
                ?.click(),
            50,
          );
        }}
      />
      <UnsavedDialog
        open={unsavedOpen}
        onCancel={() => setUnsavedOpen(false)}
        onDiscard={() => {
          setUnsavedOpen(false);
          onClose();
        }}
        onSave={async () => {
          setUnsavedOpen(false);
          const id = await save();

          if (id) {
            toast.success(t('toast.saved'));
            onClose();
          } else {
            setUnsavedOpen(true);
          }
        }}
      />
    </div>
  );

  return createPortal(content, document.body);
};

/** Subscribes to the sheet so the bar/sheet swap re-renders. */
const PhoneSheetGate: React.FC<{
  boxes: BoxMap;
  onTooLarge: (info: { fileName: string; size: number }) => void;
  onPublish: () => void;
}> = ({ boxes, onTooLarge, onPublish }) => {
  const sheet = useEditorStore((s) => s.sheet);

  return sheet ? (
    <PhoneSheet boxes={boxes} onTooLarge={onTooLarge} />
  ) : (
    <PhoneBar onPublish={onPublish} />
  );
};

/**
 * Shows the "contest not accessible" dialog once per bound contest when the
 * snapshot request fails (rows already fell back to live). Choosing live
 * rewrites the binding; "manual" opens the Data panel on an empty list.
 */
const ContestAccessGate: React.FC = () => {
  const { inaccessible } = useDesignData();
  const data = useEditorStore((s) => s.design.data);
  const setData = useEditorStore((s) => s.setData);
  const setPanel = useEditorStore((s) => s.setPanel);
  const setSheet = useEditorStore((s) => s.setSheet);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const pushModal = useEditorStore((s) => s.pushModal);
  const popModal = useEditorStore((s) => s.popModal);
  const contestId = data.source === 'contest' ? data.contestId : null;
  const show = !!inaccessible && !!contestId && dismissed !== contestId;

  useEffect(() => {
    if (!show) return undefined;
    pushModal();

    return () => popModal();
  }, [show, pushModal, popModal]);

  return (
    <ContestAccessDialog
      contestName={show ? inaccessible!.contestName : null}
      onUseLive={() => {
        setDismissed(contestId);
        setData({ source: 'live' });
      }}
      onUseManual={() => {
        setDismissed(contestId);
        setData({ source: 'manual', rows: [] });
        setPanel('data');
        setSheet('data');
      }}
    />
  );
};

export default GraphicsEditor;
