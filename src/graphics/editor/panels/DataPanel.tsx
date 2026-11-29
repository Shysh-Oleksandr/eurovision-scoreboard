'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import {
  collectScoreboards,
  hasElementOfType,
  usesStageData,
} from '../../model/elements';
import { useEditorStore } from '../editorStore';
import { Hint } from '../ui/controls';

import DataSourceEditor from './DataSourceEditor';

/**
 * The design's data source (handoff §6). Scoreboards with rows of their own
 * edit those in the inspector; the hints say which scoreboards share these.
 */
const DataPanel: React.FC = () => {
  const t = useTranslations('graphics.data');
  const data = useEditorStore((s) => s.design.data);
  const readsStage = useEditorStore((s) => usesStageData(s.design.elements));
  const listsParticipants = useEditorStore((s) =>
    hasElementOfType(s.design.elements, ['participants']),
  );
  const sharedCount = useEditorStore(
    (s) =>
      collectScoreboards(s.design.elements).filter((el) => !el.data).length,
  );
  const ownCount = useEditorStore(
    (s) => collectScoreboards(s.design.elements).filter((el) => el.data).length,
  );
  const setData = useEditorStore((s) => s.setData);

  return (
    <DataSourceEditor
      value={data}
      onChange={setData}
      readsStage={readsStage}
      hints={
        <>
          <Hint strong icon>
            {t('elementsUseThisData')}
          </Hint>
          {sharedCount > 1 && (
            <Hint>{t('sharedScoreboards', { count: sharedCount })}</Hint>
          )}
          {ownCount > 0 && (
            <Hint>{t('ownRowsScoreboards', { count: ownCount })}</Hint>
          )}
          {listsParticipants && <Hint>{t('participantsHint')}</Hint>}
        </>
      }
    />
  );
};

export default DataPanel;
