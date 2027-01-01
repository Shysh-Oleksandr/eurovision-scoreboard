'use client';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useCallback, useMemo, useState } from 'react';

import { LibraryListHeader } from '../library/LibraryLayout';

import DesignThumb from '@/graphics/components/DesignThumb';
import { useTemplateContext } from '@/graphics/editor/useEditorContext';
import { Design } from '@/graphics/model/design';
import { useOwnTiles } from '@/graphics/page/own/useOwnTiles';
import { useDesignData } from '@/graphics/render/DesignDataContext';
import { useGraphicsStudioStore } from '@/graphics/state/graphicsStudioStore';
import { EDITOR_TEMPLATES } from '@/graphics/templates/editor';

/** Mirrors `.gfx-starter-pic`. */
const HEIGHT = 112;

const StarterTile: React.FC<{
  name: string;
  title: string;
  design: Design;
  onUse: () => void;
}> = ({ name, title, design, onUse }) => {
  // The stats table is as big as its content: its shape comes later.
  const [ratio, setRatio] = useState(
    design.canvas.width / design.canvas.height,
  );
  const onRatio = useCallback((next: number) => setRatio(next), []);

  return (
    <button type="button" className="gfx-starter" title={title} onClick={onUse}>
      <span className="gfx-starter-pic">
        <DesignThumb
          design={design}
          width={Math.round(HEIGHT * ratio)}
          height={HEIGHT}
          onRatio={onRatio}
        />
      </span>
      <span className="gfx-starter-name">{name}</span>
    </button>
  );
};

/**
 * Yours, first row: a blank canvas and the starters, drawn with the contest
 * on the board (the sample final while there's none).
 */
const StarterStrip: React.FC = () => {
  const t = useTranslations('graphics.gallery');
  const openEditor = useGraphicsStudioStore((s) => s.openEditor);
  const openSheet = useGraphicsStudioStore((s) => s.openSheet);
  const ctx = useTemplateContext();
  const { isSample } = useDesignData();
  const ours = useOwnTiles();
  const starters = useMemo(
    () =>
      EDITOR_TEMPLATES.filter((tpl) => tpl.id !== 'blank' && !tpl.hidden).map(
        (tpl) => ({ tpl, design: tpl.build(ctx) }),
      ),
    [ctx],
  );

  return (
    <section>
      <LibraryListHeader
        className="!pt-0"
        label={isSample ? t('startNew') : t('startFromContest')}
      />
      <div className="gfx-starters">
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
        {ours.map(({ own, design }) => (
          <StarterTile
            key={own.id}
            name={design.name}
            title={design.name}
            design={design}
            onUse={() =>
              openSheet({ design, source: { kind: 'own', id: own.id } })
            }
          />
        ))}
        {starters.map(({ tpl, design }) => (
          <StarterTile
            key={tpl.id}
            name={t(`templates.${tpl.id}.name`)}
            title={t(`templates.${tpl.id}.description`)}
            design={design}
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

export default StarterStrip;
