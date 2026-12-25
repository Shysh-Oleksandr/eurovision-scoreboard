'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useMemo, useState } from 'react';

import Image from 'next/image';

import { PlayIcon } from '@/assets/icons/PlayIcon';
import ChoiceRow from '@/components/common/ChoiceRow';
import CustomSelect, {
  Option,
} from '@/components/common/customSelect/CustomSelect';
import Modal from '@/components/common/Modal/Modal';
import ModalBottomContent from '@/components/common/Modal/ModalBottomContent';
import { useReplayRealShow } from '@/components/setup/hooks/useReplayRealShow';
import type { Year } from '@/config';
import { CONTEST_TYPE_NAMES } from '@/data/contestTypes';
import {
  EditionHistory,
  fetchEditionHistory,
} from '@/data/history/editionHistory';
import {
  isWhatIf,
  WhatIf,
  whatIfOptions,
} from '@/data/history/realShowSnapshot';
import { getFlagPath } from '@/helpers/getFlagPath';
import { playHaptic } from '@/native/haptics';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { useWhatIfStore } from '@/state/whatIfStore';
import {
  getHostingCountryByYear,
  getHostingCountryLogo,
} from '@/theme/hosting';

type Votes = 'both' | 'jury' | 'televote';

const flagClassName = (_option: Option, type: 'display' | 'select') =>
  type === 'display' ? '!h-4 rounded-[2px]' : 'w-8 h-6';

/**
 * What if… (docs/edition-history.md §7): the edition's real final, replayed
 * with some of its real ballots left out. The switches the final can take:
 * whose votes count (a final with juries and a televote), without the Rest
 * of the World (when it voted), and any countries' votes left out: the field
 * adds one at a time, the list under it puts them back.
 */
const WhatIfModal: React.FC = () => {
  const t = useTranslations('realShow.whatIf');
  const ids = useId();
  const close = useWhatIfStore((state) => state.close);
  const pickedYear = Number(useGeneralStore((state) => state.year));
  // History opens it for its edition; elsewhere it's the setup's.
  const year = useWhatIfStore((state) => state.year) ?? pickedYear;
  const getHostingCountry = useGeneralStore((state) => state.getHostingCountry);
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const { replay } = useReplayRealShow();

  // Reopened after a what-if, it starts from that one.
  const [initial] = useState(() => {
    const { realShow } = useScoreboardStore.getState();

    return realShow?.year === year ? realShow.whatIf : undefined;
  });
  const [votes, setVotes] = useState<Votes>(initial?.only ?? 'both');
  const [withoutRestOfWorld, setWithoutRestOfWorld] = useState(
    !!initial?.withoutRestOfWorld,
  );
  const [leftOut, setLeftOut] = useState<string[]>(initial?.leftOut ?? []);
  const [history, setHistory] = useState<EditionHistory | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchEditionHistory(year).then(
      (loaded) => !cancelled && setHistory(loaded),
      () => !cancelled && setFailed(true),
    );

    return () => {
      cancelled = true;
    };
  }, [year]);

  const options = useMemo(
    () => (history ? whatIfOptions(history) : null),
    [history],
  );

  const countryByCode = useMemo(
    () => new Map(getAllCountries().map((c) => [c.code, c])),
    [getAllCountries],
  );
  const nameOf = (code: string) => countryByCode.get(code)?.name ?? code;

  // The field adds a country; the ones left out are listed under it.
  const voterOptions = useMemo<Option[]>(() => {
    if (!options) return [];
    // At least one country keeps its votes: a final without voters can't run.
    const canLeaveOutMore = leftOut.length < options.voters.length - 1;

    return [
      // A blank spacer in the list keeps the names in line with the flags.
      {
        label: leftOut.length > 0 ? t('addCountry') : t('nobody'),
        value: '',
        color: 'transparent',
        noIndicator: true,
      },
      ...options.voters
        .filter((code) => canLeaveOutMore && !leftOut.includes(code))
        .map((code) => {
          const country = countryByCode.get(code);

          return {
            label: country?.name ?? code,
            value: code,
            imageUrl: getFlagPath(country ?? code),
          };
        })
        .sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [countryByCode, leftOut, options, t]);

  const leaveOut = (code: string) => {
    if (!code || leftOut.includes(code)) return;
    playHaptic({ id: 'selection' });
    setLeftOut((codes) => [...codes, code]);
  };
  const countAgain = (code: string) => {
    playHaptic({ id: 'selection' });
    setLeftOut((codes) => codes.filter((c) => c !== code));
  };

  const whatIf: WhatIf = {
    ...(options?.channels && votes !== 'both' ? { only: votes } : {}),
    // The Rest of the World only voted in the televote.
    ...(options?.restOfWorld && withoutRestOfWorld && votes !== 'jury'
      ? { withoutRestOfWorld: true }
      : {}),
    ...(leftOut.length > 0 ? { leftOut } : {}),
  };
  const canStart = isWhatIf(whatIf);

  const start = () => {
    if (!canStart) return;
    close();
    replay(whatIf, year);
  };

  const { logo, isExisting } = getHostingCountryLogo(
    year === pickedYear
      ? getHostingCountry()
      : {
          code: getHostingCountryByYear(String(year) as Year).code,
          name: '',
        },
    true,
    shouldUse2026WhiteHeartFlags,
  );
  const titleId = `${ids}-title`;
  const summaryId = `${ids}-summary`;

  const voteChoices: { value: Votes; title: string; hint: string }[] = [
    { value: 'both', title: t('both'), hint: t('bothHint') },
    { value: 'jury', title: t('jury'), hint: t('juryHint') },
    { value: 'televote', title: t('televote'), hint: t('televoteHint') },
  ];

  return (
    <Modal
      isOpen
      onClose={close}
      ariaLabelledBy={titleId}
      ariaDescribedBy={options ? summaryId : undefined}
      containerClassName="dp-dialog !w-[min(calc(100%-1.5rem),480px)] !mx-0 !rounded-2xl"
      contentClassName="dp-flat !px-4 !pt-[18px] !pb-3 2cols:!px-[22px] 2cols:!pt-[22px] 2cols:!pb-4"
      overlayClassName="!z-[1110]"
      unstyledSurface
      withBlur
      bottomContent={
        <ModalBottomContent
          onClose={close}
          onSave={start}
          saveButtonDisabled={!canStart}
          saveButtonText={t('start')}
          saveButtonIcon={<PlayIcon className="size-[19px]" />}
          className="border-t border-[var(--hair)]"
        />
      }
    >
      <div className="text-white">
        <div className="flex items-center gap-3">
          <Image
            src={logo}
            alt=""
            className={`flex-none rounded-sm object-cover ${
              isExisting ? 'size-11' : 'w-11 h-[33px]'
            }`}
            width={44}
            height={44}
            unoptimized
          />
          <div className="min-w-0">
            <h2
              id={titleId}
              className="m-0 text-[19px] font-extrabold tracking-[-.02em] leading-[1.25] text-balance"
            >
              {t('title')}
            </h2>
            {options && (
              <p
                id={summaryId}
                className="mt-0.5 text-[13px] font-semibold leading-[1.45] text-white/75 text-pretty"
              >
                {t('summary', {
                  contest: `${CONTEST_TYPE_NAMES.esc} ${year}`,
                  count: options.finalists,
                })}
              </p>
            )}
          </div>
        </div>

        {failed && (
          <p className="mt-5 text-[13px] font-semibold leading-[1.45] text-white/85">
            {t('loadFailed')}
          </p>
        )}

        {options && (
          <div className="mt-5 flex flex-col gap-4">
            {options.channels && (
              <fieldset>
                <legend className="mb-2 text-[14px] font-extrabold">
                  {t('votesLegend')}
                </legend>
                <div className="flex flex-col gap-2">
                  {voteChoices.map((choice) => (
                    <ChoiceRow
                      key={choice.value}
                      type="radio"
                      name={`${ids}-votes`}
                      checked={votes === choice.value}
                      onChange={() => {
                        playHaptic({ id: 'selection' });
                        setVotes(choice.value);
                      }}
                      title={choice.title}
                      hint={choice.hint}
                    />
                  ))}
                </div>
              </fieldset>
            )}

            {options.restOfWorld && (
              <ChoiceRow
                type="checkbox"
                checked={withoutRestOfWorld && votes !== 'jury'}
                disabled={votes === 'jury'}
                onChange={() => {
                  playHaptic({ id: 'toggle', on: !withoutRestOfWorld });
                  setWithoutRestOfWorld((on) => !on);
                }}
                title={t('restOfWorld')}
                hint={
                  votes === 'jury'
                    ? t('restOfWorldJuryHint')
                    : t('restOfWorldHint')
                }
              />
            )}

            <div className="dp-field flex flex-col justify-center overflow-hidden rounded-xl">
              <CustomSelect
                variant="combo"
                caption={t('withoutCaption')}
                ariaLabel={t('withoutCaption')}
                chevronOnPhone
                options={voterOptions}
                value=""
                onChange={leaveOut}
                id={`${ids}-without`}
                getImageClassName={flagClassName}
              />
            </div>
            {leftOut.length > 0 && (
              <ul
                aria-label={t('withoutCaption')}
                className="-mt-2 grid grid-cols-1 gap-2 2cols:grid-cols-2"
              >
                {leftOut.map((code) => (
                  <li
                    key={code}
                    className="flex h-[40px] min-w-0 items-center gap-2.5 rounded-[10px] bg-white/[.06] pl-2.5 pr-1"
                  >
                    <img
                      src={getFlagPath(countryByCode.get(code) ?? code)}
                      alt=""
                      className="h-[18px] w-[27px] flex-none rounded-[3px] object-cover"
                    />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold">
                      {nameOf(code)}
                    </span>
                    <button
                      type="button"
                      aria-label={t('countAgain', { country: nameOf(code) })}
                      title={t('countAgain', { country: nameOf(code) })}
                      onClick={() => countAgain(code)}
                      className="grid size-8 flex-none place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <X className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};

export default WhatIfModal;
