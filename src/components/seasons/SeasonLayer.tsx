'use client';

import React from 'react';

import AddNationalFinalDialog from './AddNationalFinalDialog';
import AskOnceDialog from './AskOnceDialog';
import CountriesBoard from './CountriesBoard';
import DeleteSeasonDialog from './DeleteSeasonDialog';
import SeasonDetailsModal from './SeasonDetailsModal';
import SeasonHost from './SeasonHost';

/** Everything a season needs outside the hub's row: saving and its dialogs. */
const SeasonLayer: React.FC = () => (
  <>
    <SeasonHost />
    <CountriesBoard />
    <SeasonDetailsModal />
    <DeleteSeasonDialog />
    <AddNationalFinalDialog />
    <AskOnceDialog />
  </>
);

export default SeasonLayer;
