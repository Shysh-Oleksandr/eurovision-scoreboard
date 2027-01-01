'use client';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { LibraryListHeader } from '../library/LibraryLayout';

import DesignThumb from '@/graphics/components/DesignThumb';
import { useTemplateContext } from '@/graphics/editor/useEditorContext';
import { Design } from '@/graphics/model/design';
import { useOwnTiles } from '@/graphics/page/own/useOwnTiles';
import { useDesignData } from '@/graphics/render/DesignDataContext';
import { useGraphicsStudioStore } from '@/graphics/state/graphicsStudioStore';
import { EDITOR_TEMPLATES } from '@/graphics/templates/editor';
import { useSeen } from '@/hooks/useSeen';

/** Mirrors `.gfx-starter-pic`. */
const HEIGHT = 112;
/** Between two drawn ahead of being seen: the page stays free for a press. */
const DRAW_EVERY_MS = 120;
const DRAW_AFTER_MS = 600;

const StarterTile: React.FC<{
  name: string;
  title: string;
  design: Design;
  /** Its turn has come, seen or not. */
  isDue: boolean;
  onUse: () => void;
}> = ({ name, title, design, isDue, onUse }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const seen = useSeen(ref);
  // The stats table is as big as its content: its shape comes later.
  const [ratio, setRatio] = useState(
    design.canvas.width / design.canvas.height,
  );
  const onRatio = useCallback((next: number) => setRatio(next), []);
  const width = Math.round(HEIGHT * ratio);

  return (
    <button
      ref={ref}
      type="button"
      className="gfx-starter"
      title={title}
      onClick={onUse}
    >
      <span className="gfx-starter-pic" style={{ width }}>
        {(seen || isDue) && (
          <DesignThumb
            design={design}
            width={width}
            height={HEIGHT}
            onRatio={onRatio}
          />
        )}
      </span>
      <span className="gfx-starter-name">{name}</span>
    </button>
  );
};

/** Counts up one by one, so what isn't in sight is drawn without a stall. */
function useTurns(count: number): number {
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (turn >= count) return undefined;
    const timer = setTimeout(
      () => setTurn((n) => n + 1),
      turn === 0 ? DRAW_AFTER_MS : DRAW_EVERY_MS,
    );

    return () => clearTimeout(timer);
  }, [turn, count]);

  return turn;
}

/**
 * Yours, at the top: a blank canvas, our designs and the starters, drawn with
 * the contest on the board (the sample final while there's none). In lines
 * while the fan has no designs, then in one row, with Show all.
 */
const StarterStrip: React.FC<{ isFirst: boolean }> = ({ isFirst }) => {
  const t = useTranslations('graphics.gallery');
  const openEditor = useGraphicsStudioStore((s) => s.openEditor);
  const openSheet = useGraphicsStudioStore((s) => s.openSheet);
  const ctx = useTemplateContext();
  const { isSample } = useDesignData();
  const ours = useOwnTiles();
  const listId = useId();
  const [showsAll, setShowsAll] = useState(false);
  const starters = useMemo(
    () =>
      EDITOR_TEMPLATES.filter((tpl) => tpl.id !== 'blank').map((tpl) => ({
        tpl,
        design: tpl.build(ctx),
      })),
    [ctx],
  );
  const turn = useTurns(ours.length + starters.length);

  return (
    <section>
      <LibraryListHeader
        className="!pt-0"
        label={isSample ? t('startNew') : t('startFromContest')}
        trailing={
          !isFirst && (
            <button
              type="button"
              className="dp-lib-link -my-1.5 rounded-md py-1.5 text-[13px]"
              aria-expanded={showsAll}
              aria-controls={listId}
              onClick={() => setShowsAll((v) => !v)}
            >
              {showsAll ? t('showFewer') : t('showAll')}
            </button>
          )
        }
      />
      <div
        id={listId}
        className={`gfx-starters${isFirst || showsAll ? ' is-all' : ''}`}
      >
        <button
          type="button"
          className="gfx-starter"
          onClick={() =>
            openEditor({
              design: EDITOR_TEMPLATES[0].build(ctx),
              draftId: null,
            })
          }
        >
          <span className="gfx-starter-pic gfx-starter-pic--blank">
            <Plus className="size-7" aria-hidden="true" />
          </span>
          <span className="gfx-starter-name">{t('templates.blank.name')}</span>
        </button>
        {ours.map(({ own, design }, i) => (
          <StarterTile
            key={own.id}
            name={design.name}
            title={design.name}
            design={design}
            isDue={i < turn}
            onUse={() =>
              openSheet({ design, source: { kind: 'own', id: own.id } })
            }
          />
        ))}
        {starters.map(({ tpl, design }, i) => (
          <StarterTile
            key={tpl.id}
            name={t(`templates.${tpl.id}.name`)}
            title={t(`templates.${tpl.id}.description`)}
            design={design}
            isDue={ours.length + i < turn}
            onUse={() =>
              openSheet({
                design,
                source: { kind: 'builtin', templateId: tpl.id },
              })
            }
          />
        ))}
      </div>
    </section>
  );
};

// Opening and closing the library doesn't draw them again.
export default React.memo(StarterStrip);
