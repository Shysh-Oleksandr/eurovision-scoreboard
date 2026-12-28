'use client';
import { Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import dynamic from 'next/dynamic';

import Button from '@/components/common/Button';
import { useEventLabel } from '@/components/simulation/hooks/useEventLabel';
import { Country } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

const importWinnerPopup = () =>
  import('@/components/simulation/winner/WinnerPopup');
const WinnerPopup = dynamic(importWinnerPopup, { ssr: false });

/** The popup's fade (WINNER_CLOSE_MS; not imported, to keep it lazy). */
const CLOSE_MS = 280;
/** With no winner yet, the row needs some points to show. */
const SAMPLE_POINTS = 500;

/**
 * Plays the winner popup over the settings in the chosen style: the current
 * winner, else the hosting country with sample points.
 */
export const WinnerPopupPreviewItem: React.FC = () => {
  const t = useTranslations('settings.ui');
  const tView = useTranslations('simulation.view');
  const [state, setState] = useState<'closed' | 'open' | 'closing'>('closed');
  const timerRef = useRef<number | null>(null);
  const winnerCountry = useScoreboardStore((s) => s.winnerCountry);
  const popupStyle = useGeneralStore((s) => s.settings.winnerPopupStyle);
  const hostingCountryCode = useGeneralStore(
    (s) => s.settings.hostingCountryCode,
  );
  const getAllCountries = useCountriesStore((s) => s.getAllCountries);
  const { event } = useEventLabel();

  const country = useMemo<Country | null>(() => {
    if (winnerCountry) return winnerCountry;

    const all = getAllCountries();
    const host = all.find((c) => c.code === hostingCountryCode) ?? all[0];

    return host
      ? {
          ...host,
          juryPoints: 0,
          televotePoints: 0,
          points: SAMPLE_POINTS,
          lastReceivedPoints: null,
        }
      : null;
  }, [winnerCountry, getAllCountries, hostingCountryCode]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const close = () => {
    if (state !== 'open') return;
    setState('closing');
    timerRef.current = window.setTimeout(() => setState('closed'), CLOSE_MS);
  };

  return (
    <div className="flex items-center gap-3 px-3 py-2">
      <Button
        variant="surface"
        size="md"
        className="shrink-0"
        Icon={<Play size={15} fill="currentColor" />}
        disabled={!country}
        onClick={() => setState('open')}
      >
        {t('winnerConfettiPreview')}
      </Button>
      {country && state !== 'closed' && (
        <WinnerPopup
          country={country}
          popupStyle={popupStyle}
          over="settings"
          isClosing={state === 'closing'}
          onClose={close}
        >
          <p className="dp-winner-line">{tView('winsEvent', { event })}</p>
        </WinnerPopup>
      )}
    </div>
  );
};
