import { ChevronRight, Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import BlocDialog from './BlocDialog';
import BlocGrid from './BlocGrid';
import { ownBloc, presetBloc, ShownBloc } from './model';
import { useRelations } from './RelationsContext';

import Button from '@/components/common/Button';
import { ToggleButton } from '@/components/common/ToggleButton';
import StatsFlag from '@/components/simulation/finalStats/StatsFlag';
import { useGeneralStore } from '@/state/generalStore';
import {
  DiasporaCustomGroup,
  diasporaPresets,
} from '@/state/scoreboard/diaspora';
import { openSignIn } from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';

/** Flags in a bloc's line; the rest as a number. */
const MAX_FLAGS = 14;

/**
 * Countries that vote for each other: the fan's own blocs, then the built-in
 * ones, each with its switch. One opens at a time, as a voting grid.
 */
const BlocList: React.FC = () => {
  const t = useTranslations('settings.relations');
  const { diaspora, countryOf, flags } = useRelations();
  const setDiaspora = useGeneralStore((s) => s.setDiaspora);
  const updateBloc = useGeneralStore((s) => s.updateDiasporaCustomGroup);
  const isSignedIn = useAuthStore((s) => !!s.user);
  const [openId, setOpenId] = useState<string | null>(null);
  // What the dialog edits; it keeps its content while it closes.
  const [dialog, setDialog] = useState<{
    key: number;
    isOpen: boolean;
    bloc?: DiasporaCustomGroup;
  }>({ key: 0, isOpen: false });

  const own = (diaspora.customGroups ?? []).map(ownBloc);
  const builtIn = diasporaPresets.groups.map((group) =>
    presetBloc(group, diaspora.enabledGroupIds),
  );

  const openDialog = (bloc?: DiasporaCustomGroup) =>
    setDialog(({ key }) => ({ key: key + 1, isOpen: true, bloc }));

  const toggle = (bloc: ShownBloc) => {
    if (bloc.own) {
      updateBloc(bloc.id, { enabled: !bloc.isOn });

      return;
    }
    const { enabledGroupIds } = diaspora;

    setDiaspora({
      enabledGroupIds: bloc.isOn
        ? enabledGroupIds.filter((id) => id !== bloc.id)
        : [...enabledGroupIds, bloc.id],
    });
  };

  const row = (bloc: ShownBloc) => {
    const isOpen = openId === bloc.id;
    const name = bloc.own?.name ?? t(`blocNames.${bloc.id}`);
    const more = bloc.members.length - MAX_FLAGS;

    return (
      <li key={bloc.id} className={`dp-rel-bloc ${bloc.isOn ? '' : 'is-off'}`}>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setOpenId(isOpen ? null : bloc.id)}
            className="dp-rel-bloc-name"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
            <b className="min-w-0 [overflow-wrap:anywhere]">{name}</b>
            <span className="dp-rel-flags">
              {bloc.members.slice(0, MAX_FLAGS).map((code) => (
                <StatsFlag
                  key={code}
                  country={countryOf(code)}
                  settings={flags}
                  size="sm"
                />
              ))}
              {more > 0 && <span>+{more}</span>}
              <span className="sr-only">
                {bloc.members.map((code) => countryOf(code).name).join(', ')}
              </span>
            </span>
          </button>
          {bloc.own && (
            <button
              type="button"
              onClick={() => openDialog(bloc.own)}
              aria-label={`${t('editBloc')}: ${name}`}
              className="grid size-[44px] flex-none place-items-center rounded-xl text-white/75 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <Pencil className="size-[18px]" aria-hidden="true" />
            </button>
          )}
          <ToggleButton
            isActive={bloc.isOn}
            onToggle={() => toggle(bloc)}
            label={name}
          />
        </div>
        {isOpen && <BlocGrid bloc={bloc} />}
      </li>
    );
  };

  return (
    <>
      <div className="flex items-center justify-between gap-4 border-b border-hair-2 pb-2.5 pt-3.5">
        <p className="dp-rel-note">
          {t('blocsIntro')}
          {diaspora.useBroadPreset && ` ${t('blocsOverlap')}`}
        </p>
        <Button
          className="flex-none"
          Icon={<Plus className="size-[18px]" />}
          onClick={() => (isSignedIn ? openDialog() : openSignIn('bloc'))}
        >
          {t('newBloc')}
        </Button>
      </div>
      {own.length > 0 && (
        <>
          <h3 className="dp-rel-group !pt-3.5">{t('yours')}</h3>
          <ul className="m-0 list-none p-0">{own.map(row)}</ul>
          <h3 className="dp-rel-group">{t('builtInBlocs')}</h3>
        </>
      )}
      <ul className="m-0 list-none p-0">{builtIn.map(row)}</ul>
      <BlocDialog
        key={dialog.key}
        isOpen={dialog.isOpen}
        bloc={dialog.bloc}
        onClose={() => setDialog((current) => ({ ...current, isOpen: false }))}
        onSaved={setOpenId}
      />
    </>
  );
};

export default BlocList;
