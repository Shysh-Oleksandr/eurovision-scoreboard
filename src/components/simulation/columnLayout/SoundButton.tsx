'use client';
import { Volume2, VolumeX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import Popover from './Popover';

import Button from '@/components/common/Button';
import { RangeSlider } from '@/components/common/RangeSlider';
import { ToggleButton } from '@/components/common/ToggleButton';
import { hasShortcutBlockingOverlay } from '@/hooks/useBackHandler';
import OfficialSoundsNote from '@/soundSuggestions/OfficialSoundsNote';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { setSoundOn, useThemeSoundState } from '@/theme/sound/source';

const SLIDER =
  'min-w-0 [&_.range-wrapper]:mt-0 [&_input]:touch-none [&_.range-wrapper]:mb-0';
/** The board has settled before a box asks something. */
const OFFER_DELAY_MS = 1500;

type VolumeKey = 'themeSoundVolume' | 'themeAmbienceVolume';

const VolumeRow = ({
  label,
  settingKey,
  disabled,
}: {
  label: string;
  settingKey: VolumeKey;
  disabled: boolean;
}) => {
  const value = useGeneralStore((state) => state.settings[settingKey]);
  const setSettings = useGeneralStore((state) => state.setSettings);
  const id = `sound-${settingKey}`;

  return (
    <div
      inert={disabled}
      className={`flex min-h-[44px] flex-col justify-center gap-1.5 ${
        disabled ? 'opacity-40' : ''
      }`}
    >
      <div className="flex items-baseline justify-between text-[13px] font-bold">
        <label htmlFor={id}>{label}</label>
        <span className="tabular-nums text-white/75">{value}</span>
      </div>
      <RangeSlider
        id={id}
        min={0}
        max={100}
        step={1}
        value={value}
        onChange={(next) => setSettings({ [settingKey]: next })}
        displayValue={false}
        delay={0}
        containerClassName={SLIDER}
      />
    </div>
  );
};

const SoundPanel = ({ onLeave }: { onLeave: () => void }) => {
  const t = useTranslations('simulation.sound');
  const { isOn, hasMusic, isOfficial } = useThemeSoundState();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-[34px] items-center justify-between gap-3">
        <span className="text-[14.5px] font-extrabold">{t('title')}</span>
        <ToggleButton
          isActive={isOn}
          onToggle={() => setSoundOn(!isOn)}
          label={t('title')}
        />
      </div>
      <VolumeRow
        label={t('effects')}
        settingKey="themeSoundVolume"
        disabled={!isOn}
      />
      {hasMusic && (
        <VolumeRow
          label={t('music')}
          settingKey="themeAmbienceVolume"
          disabled={!isOn}
        />
      )}
      {isOfficial && <OfficialSoundsNote onLeave={onLeave} />}
    </div>
  );
};

/**
 * Whether to ask now: once the board has stood still for a moment, not under
 * a dialog or the setup, and not while a presentation runs.
 */
const useOffer = (isAsking: boolean) => {
  const isSetupOpen = useCountriesStore((state) => state.eventSetupModalOpen);
  const isPresenting = useGeneralStore(
    (state) => state.presentationSettings.isPresenting,
  );
  const canAsk = isAsking && !isSetupOpen && !isPresenting;
  const [isDue, setIsDue] = useState(false);

  useEffect(() => {
    if (!canAsk) {
      setIsDue(false);

      return undefined;
    }

    // Another dialog may be open for a while: look again.
    const timer = setInterval(() => {
      if (hasShortcutBlockingOverlay()) return;
      setIsDue(true);
      clearInterval(timer);
    }, OFFER_DELAY_MS);

    return () => clearInterval(timer);
  }, [canAsk]);

  return canAsk && isDue;
};

const SoundOffer = () => {
  const t = useTranslations('simulation.sound');

  return (
    <>
      <p className="mb-3 text-[15px] font-extrabold leading-tight">
        {t('offer')}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="cta"
          size="md"
          className="flex-auto justify-center !text-[13.5px]"
          onClick={() => setSoundOn(true)}
        >
          {t('turnOn')}
        </Button>
        <Button
          variant="surface"
          size="md"
          className="flex-auto justify-center !text-[13.5px]"
          onClick={() => setSoundOn(false)}
        >
          {t('noThanks')}
        </Button>
      </div>
    </>
  );
};

/**
 * The show's sound (docs/sound-library.md §5): on or off, effects and music.
 * Only when the theme has sound. An official theme starts silent and asks
 * once, under the button it is changed with later.
 */
const SoundButton = ({
  size,
  className = '',
  preferAbove = false,
}: {
  size: 'md' | 'lg';
  className?: string;
  preferAbove?: boolean;
}) => {
  const t = useTranslations('simulation.sound');
  const { hasSound, isOn, isAsking } = useThemeSoundState();
  const ref = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isOffering = useOffer(isAsking) && !isOpen;
  const Icon = isOn ? Volume2 : VolumeX;

  if (!hasSound) return null;

  const anchor = (ref.current?.firstElementChild as HTMLElement) ?? null;

  return (
    <>
      <div ref={ref} className="contents">
        <Button
          variant="surface"
          size={size}
          title={t('title')}
          shortcut="sound"
          aria-label={isOn ? t('isOn') : t('isOff')}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          className={`${className} ${isOpen ? 'is-on' : ''}`}
          Icon={
            <Icon className={size === 'lg' ? 'size-[22px]' : 'size-[18px]'} />
          }
          onClick={() => setIsOpen((open) => !open)}
        />
      </div>
      <Popover
        open={isOpen}
        anchor={anchor}
        onClose={() => setIsOpen(false)}
        ariaLabel={t('title')}
        preferAbove={preferAbove}
        align="center"
        className="w-[272px]"
      >
        <SoundPanel onLeave={() => setIsOpen(false)} />
      </Popover>
      <Popover
        open={isOffering}
        anchor={anchor}
        onClose={() => {}}
        isPersistent
        ariaLabel={t('offer')}
        preferAbove={preferAbove}
        align="center"
        className="w-[272px]"
      >
        <SoundOffer />
      </Popover>
    </>
  );
};

export default SoundButton;
