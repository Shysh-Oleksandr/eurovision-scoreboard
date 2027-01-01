import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useState } from 'react';

import AffinitySlider from './AffinitySlider';
import CountrySelect from './CountrySelect';
import { useRelations } from './RelationsContext';

import { TextField } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
import { toastWithAction } from '@/components/common/ToastBody';
import StatsFlag from '@/components/simulation/finalStats/StatsFlag';
import { useGeneralStore } from '@/state/generalStore';
import {
  DiasporaCustomGroup,
  newDiasporaGroupId,
} from '@/state/scoreboard/diaspora';

/** "More +55": clearly friends, without a sure 12. */
const DEFAULT_BASE = 55;
const MIN_MEMBERS = 2;

interface BlocDialogProps {
  isOpen: boolean;
  /** The bloc to edit; none makes a new one. */
  bloc?: DiasporaCustomGroup;
  onClose: () => void;
  onSaved: (id: string) => void;
}

/** A bloc of the fan's own: its name, its countries, how close they are. */
const BlocDialog: React.FC<BlocDialogProps> = ({
  isOpen,
  bloc,
  onClose,
  onSaved,
}) => {
  const t = useTranslations('settings.relations');
  const id = useId();
  const { countryOf, flags } = useRelations();
  const add = useGeneralStore((s) => s.addDiasporaCustomGroup);
  const update = useGeneralStore((s) => s.updateDiasporaCustomGroup);
  const remove = useGeneralStore((s) => s.removeDiasporaCustomGroup);
  const setDiaspora = useGeneralStore((s) => s.setDiaspora);
  const [name, setName] = useState(bloc?.name ?? '');
  const [members, setMembers] = useState(bloc?.memberCodes ?? []);
  const [base, setBase] = useState(bloc?.base ?? DEFAULT_BASE);

  const save = () => {
    const fields = { name: name.trim(), memberCodes: members, base };

    if (bloc) {
      update(bloc.id, fields);
      onSaved(bloc.id);
    } else {
      const newId = newDiasporaGroupId();

      add({ id: newId, ...fields, enabled: true, pairs: [] });
      onSaved(newId);
    }
    onClose();
  };

  // It can come back, so it just goes.
  const removeBloc = () => {
    if (!bloc) return;
    const before = useGeneralStore.getState().settings.diaspora.customGroups;

    remove(bloc.id);
    onClose();
    toastWithAction({
      type: 'info',
      message: t('blocDeleted', { name: bloc.name }),
      action: t('undo'),
      doneLabel: t('blocBack'),
      onAction: () => {
        const { customGroups = [] } =
          useGeneralStore.getState().settings.diaspora;

        if (customGroups.some((g) => g.id === bloc.id)) return;
        const at = before.findIndex((g) => g.id === bloc.id);

        setDiaspora({
          customGroups: [
            ...customGroups.slice(0, at),
            before[at],
            ...customGroups.slice(at),
          ],
        });
      },
    });
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="!z-[1002]"
      title={t(bloc ? 'editBloc' : 'newBloc')}
      action={{
        label: t(bloc ? 'save' : 'createBloc'),
        onClick: save,
        disabled: !name.trim() || members.length < MIN_MEMBERS,
      }}
      lead={
        bloc && { label: t('deleteBloc'), onClick: removeBloc, tone: 'danger' }
      }
    >
      <div className="flex flex-col gap-3">
        <TextField
          data-autofocus=""
          label={t('blocName')}
          value={name}
          onValue={setName}
          placeholder={t('blocNamePlaceholder')}
          autoComplete="off"
        />
        {members.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {members.map((code) => (
              <li key={code} className="dp-rel-member">
                <StatsFlag
                  country={countryOf(code)}
                  settings={flags}
                  size="sm"
                />
                <span className="min-w-0 truncate">{countryOf(code).name}</span>
                <button
                  type="button"
                  onClick={() => setMembers(members.filter((c) => c !== code))}
                  aria-label={t('removeCountry', {
                    country: countryOf(code).name,
                  })}
                >
                  <X className="size-[15px]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <CountrySelect
          label={t('add')}
          onPick={(code) => setMembers([...members, code])}
          without={members}
        />
        <div className="pt-1.5">
          <AffinitySlider
            id={`${id}-base`}
            label={t('eachOther')}
            value={base}
            onChange={setBase}
          >
            {!!bloc?.pairs?.length && (
              <p className="dp-rel-note mt-1.5">{t('pairsStay')}</p>
            )}
          </AffinitySlider>
        </div>
      </div>
      <span className="sr-only" aria-live="polite">
        {members.length < MIN_MEMBERS ? t('twoUp') : ''}
      </span>
    </Dialog>
  );
};

export default BlocDialog;
