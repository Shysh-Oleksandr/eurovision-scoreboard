'use client';
import React, { useEffect, useRef, useState } from 'react';

import { useCountryAssignments } from '@/components/setup/hooks/useCountryAssignments';
import { useInitialLineup } from '@/components/setup/hooks/useInitialLineup';
import { exportThumb } from '@/graphics/cloud/publishDesign';
import { isBlankDataUrl } from '@/graphics/export/blankPicture';
import { Design, parseDesign } from '@/graphics/model/design';
import {
  DesignDataProvider,
  useDesignData,
} from '@/graphics/render/DesignDataContext';
import { DesignStage } from '@/graphics/render/DesignStage';
import { useCountriesStore } from '@/state/countriesStore';

/** What `scripts/graphics-redraw-thumbs.mjs` calls on this page. */
interface Redraw {
  dataUrl: string;
  /** Pictures of the design that no longer load. */
  gone: string[];
  blank: boolean;
}

declare global {
  interface Window {
    redrawThumb?: (json: unknown) => Promise<Redraw>;
    isBlankThumb?: (dataUrl: string) => Promise<boolean>;
  }
}

const sleep = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const LONGEST_WAIT_MS = 20000;

const DataStatus: React.FC = () => (
  <i hidden data-status={useDesignData().status} />
);

const RedrawThumbs: React.FC = () => {
  const [job, setJob] = useState<{ design: Design; n: number } | null>(null);
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const nRef = useRef(0);

  // "Participating countries" lists the app's own line-up here.
  useInitialLineup();
  useCountryAssignments();
  useEffect(() => {
    useCountriesStore
      .getState()
      .setInitialCountriesForYear('2026', { contestType: 'esc' });
  }, []);

  useEffect(() => {
    window.isBlankThumb = isBlankDataUrl;
    window.redrawThumb = async (json) => {
      const design = parseDesign(json);

      nRef.current += 1;
      const n = nRef.current;
      const started = Date.now();

      setJob({ design, n });
      // Drawn, fitted, loaded, and the same twice in a row.
      let calm = 0;
      let last = '';

      while (calm < 4 && Date.now() - started < LONGEST_WAIT_MS) {
        // eslint-disable-next-line no-await-in-loop
        await sleep(60);
        const el = nodeRef.current;
        const root = el?.closest(`[data-job="${n}"]`);
        const isReady =
          !!el &&
          !!root &&
          !root.querySelector('[data-status="loading"]') &&
          !el.querySelector('[data-fit-pending]') &&
          Array.from(el.querySelectorAll('img')).every(
            (img) => img.complete || img.loading === 'lazy',
          ) &&
          document.fonts.status === 'loaded';
        const now = el ? `${el.scrollHeight}:${el.innerHTML.length}` : '';

        calm = isReady && now === last ? calm + 1 : 0;
        last = now;
      }
      const node = nodeRef.current!;
      const gone = Array.from(node.querySelectorAll('img'))
        .filter((img) => img.complete && !img.naturalWidth)
        .map((img) => img.src);
      const { dataUrl } = await exportThumb(node, {
        width: node.offsetWidth,
        height: node.offsetHeight,
      });

      return { dataUrl, gone, blank: await isBlankDataUrl(dataUrl) };
    };

    return () => {
      delete window.redrawThumb;
      delete window.isBlankThumb;
    };
  }, []);

  return job ? (
    // Tables take the colour around them: white, as in the editor.
    <div key={job.n} data-job={job.n} className="text-white">
      <DesignDataProvider binding={job.design.data}>
        <DataStatus />
        <DesignStage design={job.design} zoom={0.5} nodeRef={nodeRef} />
      </DesignDataProvider>
    </div>
  ) : null;
};

export default RedrawThumbs;
