'use client';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useState } from 'react';

import OddsSlider from './odds/OddsSlider';
import BlocList from './relations/BlocList';
import ChangesTable from './relations/ChangesTable';
import CountryTable from './relations/CountryTable';
import ExampleVote from './relations/ExampleVote';
import {
  BuiltIn,
  builtInOf,
  builtInPatch,
  changedVotes,
  defaultsPatch,
  firstCountry,
  isChanged,
} from './relations/model';
import { RelationsProvider, useRelations } from './relations/RelationsContext';

import CaptionSelect from '@/components/common/CaptionSelect';
import Segmented from '@/components/common/Segmented';
import { SwitchRow } from '@/components/common/Switch';
import { BaseCountry } from '@/models';
import { playHaptic } from '@/native/haptics';
import { useGeneralStore } from '@/state/generalStore';
import { DiasporaSettings } from '@/state/scoreboard/diaspora';
import { useSettingsModalStore } from '@/state/settingsModalStore';

type View = 'countries' | 'blocs' | 'changes';

const BUILT_IN: BuiltIn[] = ['main', 'all', 'none'];

interface RelationsSettingsProps {
  participants: BaseCountry[];
}

/**
 * Who votes for whom in random votes, laid out like Odds: a country's
 * friends and rivals (or the blocs, or everything the fan changed) on the
 * left, one column of controls on the right that stays put, folded above the
 * list when narrow. Every relation in effect shows, whichever set it's from
 * (docs/voting-simulation-engine-and-diaspora.md §5).
 */
const RelationsSettings: React.FC<RelationsSettingsProps> = ({
  participants,
}) => (
  <RelationsProvider participants={participants}>
    <RelationsView />
  </RelationsProvider>
);

const RelationsView: React.FC = () => {
  const t = useTranslations('settings.relations');
  const id = useId();
  const { diaspora, now, base, entries } = useRelations();
  const setDiaspora = useGeneralStore((s) => s.setDiaspora);
  const [view, setView] = useState<View>('countries');
  const [code, setCode] = useState(() =>
    firstCountry(
      now,
      entries.map((c) => c.code),
    ),
  );
  const [isSliderOpen, setSliderOpen] = useState(false);
  const [liveStrength, setLiveStrength] = useState(diaspora.strength);
  const [last, setLast] = useState<{
    message: string;
    before: DiasporaSettings;
  } | null>(null);
  /** Bumped when many values change at once: the list sorts again. */
  const [orderKey, setOrderKey] = useState(0);
  const { enabled, strength } = diaspora;
  const builtIn = builtInOf(diaspora);
  const changes = changedVotes(diaspora.overrides, base).length;

  useEffect(() => setLiveStrength(strength), [strength]);

  // Settings stays mounted while closed: the Undo is for this visit only.
  useEffect(
    () => () => {
      setLast(null);
      setSliderOpen(false);
    },
    [],
  );

  // The search's "Voting blocs", also when this tab was open before.
  const wantsBlocs = useSettingsModalStore((s) => s.wantsBlocs);

  useEffect(() => {
    if (!wantsBlocs) return;
    setView('blocs');
    useSettingsModalStore.getState().setWantsBlocs(false);
  }, [wantsBlocs]);

  const runBulk = (message: string, patch: Partial<DiasporaSettings>) => {
    setLast({ message, before: diaspora });
    setDiaspora(patch);
    setOrderKey((key) => key + 1);
  };

  const undo = () => {
    if (!last) return;
    const { before } = last;

    // Blocs made or changed since stay.
    setDiaspora({
      strength: before.strength,
      useBroadPreset: before.useBroadPreset,
      useSpecialPairs: before.useSpecialPairs,
      enabledGroupIds: before.enabledGroupIds,
      overrides: before.overrides,
    });
    setLast(null);
    setOrderKey((key) => key + 1);
    playHaptic({ id: 'undo' });
  };

  const show = (next: View) => {
    setView(next);
    setLast(null);
  };

  const slider = (sliderId: string, labelled: boolean) => (
    <OddsSlider
      id={sliderId}
      label={labelled ? t('effectOnVotes') : undefined}
      ariaLabelledBy={labelled ? undefined : `${id}-caption`}
      value={strength}
      onChange={(value) => {
        setDiaspora({ strength: value });
        setLast(null);
      }}
      onLive={setLiveStrength}
      minLabel={t('effectNone')}
      maxLabel={t('effectStrong')}
    />
  );

  return (
    <div className="dp-odds dp-rel dp-flat">
      <div className="dp-odds-layout">
        <div className="dp-odds-side">
          <SwitchRow
            label={t('friendsAndRivals')}
            hint={t(enabled ? 'intro' : 'introOff')}
            isOn={enabled}
            onChange={(isOn) => setDiaspora({ enabled: isOn })}
          />
          <div
            inert={!enabled}
            className={`flex flex-col gap-[10px] transition-opacity ${
              enabled ? '' : 'opacity-40'
            }`}
          >
            <Segmented<'countries' | 'blocs'>
              equal
              ariaLabel={t('viewLabel')}
              value={view === 'blocs' ? 'blocs' : 'countries'}
              onChange={show}
              options={[
                { value: 'countries', label: t('countries') },
                { value: 'blocs', label: t('blocs') },
              ]}
            />
            <div className="dp-rel-wide pb-1 pt-1.5">
              {slider(`${id}-effect`, true)}
            </div>
            <div className="dp-rel-sets">
              <div className="dp-rel-narrow min-w-0">
                <button
                  type="button"
                  aria-expanded={isSliderOpen}
                  onClick={() => setSliderOpen((open) => !open)}
                  className={`dp-act ${
                    isSliderOpen ? 'is-on' : ''
                  } flex h-[46px] w-full min-w-0 items-center gap-2 rounded-xl pl-3 pr-2.5 text-left normal-case`}
                >
                  <span className="min-w-0 flex-1">
                    <span
                      id={`${id}-caption`}
                      className="block truncate text-[11.5px] font-semibold leading-[1.15] text-white/75"
                    >
                      {t('effectOnVotes')}
                    </span>
                    <span className="block text-[14px] font-bold leading-[1.35] tabular-nums">
                      {liveStrength}
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`size-4 flex-none text-white/70 transition-transform ${
                      isSliderOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
              <CaptionSelect<BuiltIn>
                caption={t('builtIn')}
                value={builtIn}
                onChange={(choice) =>
                  runBulk(t(`builtInDone.${choice}`), builtInPatch(choice))
                }
                options={BUILT_IN.map((choice) => ({
                  value: choice,
                  label: t(`builtInNames.${choice}`),
                  description: t(`builtInHints.${choice}`),
                }))}
              />
            </div>
            {isSliderOpen && (
              <div className="dp-rel-narrow dp-odds-pop rounded-[14px] px-3.5 pb-3 pt-4">
                {slider(`${id}-effect-pop`, false)}
              </div>
            )}
            {(last || isChanged(diaspora, changes)) && (
              <p className="dp-rel-note flex flex-wrap gap-x-2.5">
                {last ? (
                  <>
                    <span>{last.message}</span>
                    <button
                      type="button"
                      onClick={undo}
                      className="dp-rel-link"
                    >
                      {t('undo')}
                    </button>
                  </>
                ) : (
                  <>
                    {changes > 0 && (
                      <>
                        <span>{t('youChanged', { count: changes })}</span>
                        {view !== 'changes' && (
                          <button
                            type="button"
                            onClick={() => show('changes')}
                            className="dp-rel-link"
                          >
                            {t('showChanges')}
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        runBulk(t('defaultsDone'), defaultsPatch());
                        if (view === 'changes') setView('countries');
                      }}
                      className="dp-rel-link"
                    >
                      {t('backToDefaults')}
                    </button>
                  </>
                )}
              </p>
            )}
          </div>
        </div>

        <div className="dp-odds-list min-w-0">
          <div
            inert={!enabled}
            className={`transition-opacity ${enabled ? '' : 'opacity-40'}`}
          >
            {view === 'countries' && (
              <CountryTable
                code={code}
                onCodeChange={setCode}
                orderKey={`${orderKey}`}
              />
            )}
            {view === 'blocs' && <BlocList />}
            {view === 'changes' && (
              <ChangesTable onClose={() => setView('countries')} />
            )}
          </div>
          {view === 'countries' && <ExampleVote key={code} code={code} />}
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {last?.message ?? ''}
      </p>
    </div>
  );
};

export default RelationsSettings;
