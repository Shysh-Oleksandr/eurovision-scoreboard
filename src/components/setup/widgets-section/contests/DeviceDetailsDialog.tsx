'use client';
import { useTranslations } from 'next-intl';
import React, { useId, useState } from 'react';

import {
  hostingOptionImageClassName,
  useHostingCountryOptions,
} from './dialogFields';
import { parseContestYear } from './saveContest';

import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { TextField } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
import { DEFAULT_HOSTING_COUNTRY_CODE } from '@/data/data';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useGeneralStore } from '@/state/generalStore';

interface DeviceDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  returnFocusTo?: () => HTMLElement | null | undefined;
}

/**
 * The name, year and host of an open contest that has no details on the
 * account to edit: not saved yet, another fan's, or a season's that is only
 * here. They're the setup's own (`settings`), like its logo in `LogoDialog`;
 * saving the contest, or its season, takes them along. Mounted per open.
 */
const DeviceDetailsDialog: React.FC<DeviceDetailsDialogProps> = ({
  isOpen,
  onClose,
  returnFocusTo,
}) => {
  const t = useTranslations();
  const tDialog = useTranslations('widgets.contests.saveDialog');
  const tDetails = useTranslations('widgets.contests.deviceDetails');
  const hostId = useId();
  const inSeason = useSeasonStore((state) => !!state.season);
  const setSettings = useGeneralStore((state) => state.setSettings);
  const [start] = useState(() => useGeneralStore.getState().settings);
  const [name, setName] = useState(start.contestName);
  const [year, setYear] = useState(start.contestYear);
  const [host, setHost] = useState(
    start.hostingCountryCode || DEFAULT_HOSTING_COUNTRY_CODE,
  );
  const [showErrors, setShowErrors] = useState(false);
  const hosts = useHostingCountryOptions();

  const nameError = !name.trim();
  const yearError = parseContestYear(year) === null;

  const save = () => {
    if (nameError || yearError) {
      setShowErrors(true);

      return;
    }
    setSettings({
      contestName: name.trim(),
      contestYear: String(parseContestYear(year)),
      hostingCountryCode: host,
    });
    onClose();
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
      overlayClassName="!z-[1002]"
      title={tDetails('title')}
      text={inSeason ? tDetails('hintSeason') : tDetails('hint')}
      action={{ label: tDialog('buttonDetails'), onClick: save }}
    >
      <div className="flex flex-col gap-2.5">
        <TextField
          label={tDialog('name')}
          value={name}
          onValue={setName}
          maxLength={120}
          autoComplete="off"
          error={
            showErrors && nameError
              ? t('widgets.contests.contestNameIsRequired')
              : undefined
          }
        />
        <div className="flex items-start gap-2.5">
          <CustomSelect
            id={`${hostId}-host`}
            className="flex-1"
            label={t('widgets.contests.hostingCountry')}
            options={hosts.options}
            groups={hosts.groups}
            value={host}
            onChange={setHost}
            getImageClassName={hostingOptionImageClassName}
          />
          <TextField
            label={t('common.year')}
            value={year}
            onValue={(next) => setYear(next.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            autoComplete="off"
            className="w-[110px] flex-none"
            error={showErrors && yearError ? tDialog('yearInvalid') : undefined}
          />
        </div>
      </div>
    </Dialog>
  );
};

export default DeviceDetailsDialog;
