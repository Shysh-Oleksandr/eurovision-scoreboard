'use client';
import { useTranslations } from 'next-intl';
import React, { useCallback, useRef, useState } from 'react';

import { ExportEngine, exportNode } from '../export/exportNode';

import { ExportFormat, useEditorStore } from './editorStore';

import { saveFile, shareFile } from '@/helpers/fileActions';
import { toast } from '@/helpers/toast';
import { askForReviewSoon } from '@/native/review';

export interface ExportResultState {
  dataUrl: string;
  width: number;
  height: number;
  format: ExportFormat;
  /** The scale used: below the one picked when a phone capped the size. */
  scale: number;
}

export type ExportStatus =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; result: ExportResultState }
  | { kind: 'failed'; engine: ExportEngine };

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'design';

const dataUrlToBlob = async (dataUrl: string): Promise<Blob> =>
  (await fetch(dataUrl)).blob();

/**
 * Export the stage node at design size × scale. One deterministic pass; on
 * failure the user can retry or switch to the other engine (`exportNode`
 * already falls back to html-to-image when snapdom throws). Download, Web
 * Share and clipboard copy of the last result.
 */
export function useEditorExport(
  designNodeRef: React.RefObject<HTMLDivElement | null>,
) {
  const t = useTranslations('graphics.export');
  const tc = useTranslations('common');
  const [status, setStatus] = useState<ExportStatus>({ kind: 'idle' });
  const engineRef = useRef<ExportEngine>('snapdom');
  const busyRef = useRef(false);

  const run = useCallback(
    async (engine?: ExportEngine) => {
      const node = designNodeRef.current;
      const { design, exportFormat, exportScale } = useEditorStore.getState();

      if (!node || busyRef.current) return;
      if (engine) engineRef.current = engine;
      busyRef.current = true;
      setStatus({ kind: 'busy' });
      try {
        const result = await exportNode(node, {
          width: design.canvas.width,
          height: design.canvas.height,
          scale: exportScale,
          format: exportFormat,
          quality: 0.92,
          engine: engineRef.current,
        });

        if (process.env.NODE_ENV === 'development' && result.warnings.length) {
          // eslint-disable-next-line no-console
          console.warn(
            `[graphics] export via ${
              result.engine
            }, ${result.durationMs.toFixed(0)} ms:\n${result.warnings.join(
              '\n',
            )}`,
          );
        }
        setStatus({
          kind: 'done',
          result: {
            dataUrl: result.dataUrl,
            // Phones export at a lower scale than asked (exportSize.ts).
            width: result.width,
            height: result.height,
            format: exportFormat,
            scale: result.scale,
          },
        });
      } catch (error) {
        console.error('Failed to export design.', error);
        setStatus({ kind: 'failed', engine: engineRef.current });
      } finally {
        busyRef.current = false;
      }
    },
    [designNodeRef],
  );

  const retryOtherEngine = useCallback(
    () => run(engineRef.current === 'snapdom' ? 'html-to-image' : 'snapdom'),
    [run],
  );

  const close = useCallback(() => setStatus({ kind: 'idle' }), []);

  const fileName = useCallback(
    (result: ExportResultState) =>
      `${slug(useEditorStore.getState().design.name)}.${
        result.format === 'jpeg' ? 'jpg' : 'png'
      }`,
    [],
  );

  const download = useCallback(
    async (result: ExportResultState) => {
      const name = fileName(result);

      try {
        const saved = await saveFile(result.dataUrl, name);

        if (saved.kind === 'downloaded') {
          toast.success(t('toast.downloaded', { name }));
        } else if (saved.kind === 'saved') {
          toast.success(tc('savedTo', { folder: saved.folder }));
        }
        if (saved.kind !== 'cancelled') askForReviewSoon('image-shared');
      } catch (err) {
        console.error('Save failed:', err);
        toast.error(t('toast.shareFailed'));
      }
    },
    [fileName, t, tc],
  );

  const share = useCallback(
    async (result: ExportResultState) => {
      try {
        const shared = await shareFile({
          data: result.dataUrl,
          fileName: fileName(result),
          title: useEditorStore.getState().design.name,
        });

        if (shared === 'unsupported') toast.error(t('toast.shareUnsupported'));
        if (shared === 'shared') askForReviewSoon('image-shared');
      } catch (err) {
        console.error('Share failed:', err);
        toast.error(t('toast.shareFailed'));
      }
    },
    [fileName, t],
  );

  const copy = useCallback(
    async (result: ExportResultState) => {
      try {
        if (
          typeof ClipboardItem === 'undefined' ||
          !navigator.clipboard?.write
        ) {
          throw new Error('clipboard-unsupported');
        }
        let blob = await dataUrlToBlob(result.dataUrl);

        // Clipboards accept PNG only: re-encode JPEG exports.
        if (blob.type !== 'image/png') {
          const bitmap = await createImageBitmap(blob);
          const canvas = document.createElement('canvas');

          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
          blob = await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob(
              (b) => (b ? resolve(b) : reject(new Error('encode'))),
              'image/png',
            ),
          );
        }
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ]);
        toast.success(t('toast.copied'));
      } catch (err) {
        console.error('Copy failed:', err);
        toast.error(t('toast.copyFailed'));
      }
    },
    [t],
  );

  return { status, run, retryOtherEngine, close, download, share, copy };
}
