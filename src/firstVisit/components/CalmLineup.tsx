'use client';
import React, { useState } from 'react';

import { useLineupModelContext } from '@/components/setup/hub/lineup/LineupProvider';
import StageCard from '@/components/setup/hub/lineup/StageCard';

/**
 * The calmer setup's lineup: the setup's own stage cards, folded and
 * without their tools, to unfold and look at.
 */
const CalmLineup: React.FC<{ isGfOnly: boolean }> = ({ isGfOnly }) => {
  const { stages } = useLineupModelContext();
  // Not the remembered folding: that's for the full setup, open by default.
  const [open, setOpen] = useState<Record<string, boolean>>({});

  return (
    <>
      {stages.map(({ stage, listId, codes, isFinal, qualifiers }, i) => (
        <StageCard
          key={stage.id}
          title={stage.name}
          listId={listId}
          codes={codes}
          kind={isFinal ? 'final' : 'semi'}
          index={i + 1}
          stage={stage}
          qualifiers={isGfOnly ? null : qualifiers}
          matches={null}
          eager={i === 0}
          readOnly={{
            expanded: !!open[stage.id],
            onToggle: () =>
              setOpen((state) => ({ ...state, [stage.id]: !state[stage.id] })),
          }}
        />
      ))}
    </>
  );
};

export default CalmLineup;
