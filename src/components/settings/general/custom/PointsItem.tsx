import React from 'react';

import { useGlobalPointsSystemController } from '../../pointsSystem/useGlobalPointsSystemController';

import StagePointsSection from '@/components/setup/post-setup/general/StagePointsSection';

const T = 'setup.stageSetup';

/** Message keys the search looks through. */
export const POINTS_SEARCH_KEYS = [
  `${T}.points`,
  `${T}.pointsSystem`,
  `${T}.separatePoints`,
  `${T}.juryPoints`,
  `${T}.televotePoints`,
  `${T}.sameEntry`,
  `${T}.sameEntryHint`,
];

/** The points every stage gives, unless it has its own (its stage setup). */
export const PointsItem: React.FC = () => (
  <StagePointsSection controller={useGlobalPointsSystemController()} />
);
