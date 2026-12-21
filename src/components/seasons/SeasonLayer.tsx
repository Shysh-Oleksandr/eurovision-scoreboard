'use client';

import React from 'react';

import AddNationalFinalDialog from './AddNationalFinalDialog';
import AskOnceDialog from './AskOnceDialog';
import CopySeasonDialog from './CopySeasonDialog';
import CountriesBoard from './CountriesBoard';
import DeleteSeasonDialog from './DeleteSeasonDialog';
import SeasonDetailsModal from './SeasonDetailsModal';
import SeasonHost from './SeasonHost';
import SeasonShareImageModal from './SeasonShareImageModal';
import SeasonShareModal from './SeasonShareModal';

/** Everything a season needs outside the hub's row: saving and its dialogs. */
const SeasonLayer: React.FC = () => (
  <>
    <SeasonHost />
    <CountriesBoard />
    <SeasonDetailsModal />
    <DeleteSeasonDialog />
    <AddNationalFinalDialog />
    <AskOnceDialog />
    <SeasonShareModal />
    <CopySeasonDialog />
    <SeasonShareImageModal />
  </>
);

export default SeasonLayer;
