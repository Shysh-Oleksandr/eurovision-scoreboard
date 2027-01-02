import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useState } from 'react';

import type { ChoiceItem, SettingsEnv, SettingsItem } from './model/types';
import { ChoiceRow } from './rows/ChoiceRow';
import { SliderRow } from './rows/SliderRow';
import { StepperRow } from './rows/StepperRow';
import { SwitchRow } from './rows/SwitchRow';

import { Settings, useGeneralStore } from '@/state/generalStore';

/** Whether a setting's own settings have anything to do right now. */
export const hasActiveChildren = (
  item: SettingsItem,
  settings: Settings,
): boolean => {
  if (item.kind === 'switch') {
    return settings[item.settingKey] === (item.values?.on ?? true);
  }
  if ('choice' in item) {
    return item.childrenWhen?.(item.choice.get(settings)) ?? true;
  }

  return true;
};

/** The line under a setting's name: its picked option's, else its own. */
const useHint = (item: SettingsItem): string | undefined => {
  const t = useTranslations();
  const pickedKey = useGeneralStore((s) =>
    'choice' in item
      ? item
          .options()
          .find((option) => option.value === item.choice.get(s.settings))
          ?.descKey
      : undefined,
  );
  const key = pickedKey ?? item.descKey;

  return key ? t(key) : undefined;
};

interface ItemControlProps {
  item: SettingsItem;
  query?: string;
  /** Before its own line: which setting it belongs to (search). */
  context?: string;
}

/** One setting without the ones under it. */
export const ItemControl: React.FC<ItemControlProps> = ({
  item,
  query,
  context,
}) => {
  const hint = [context, useHint(item)].filter(Boolean).join(' ') || undefined;

  switch (item.kind) {
    case 'switch':
      return <SwitchRow item={item} hint={hint} query={query} />;
    case 'slider':
      return (
        <>
          <SliderRow item={item} />
          {context && <p className="dp-set-note">{context}</p>}
        </>
      );
    case 'stepper':
      return <StepperRow item={item} hint={hint} query={query} />;
    case 'custom':
      return <>{item.render({ query: query ?? '' })}</>;
    default:
      return <ChoiceRow item={item} hint={hint} query={query} />;
  }
};

interface ItemNodeProps {
  item: SettingsItem;
  env: SettingsEnv;
}

/** Children that wait behind a line of their own (`foldKey`). */
const Fold: React.FC<{ foldKey: string; children: React.ReactNode }> = ({
  foldKey,
  children,
}) => {
  const t = useTranslations();
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="dp-set-fold dp-lib-link"
      >
        {t(foldKey)}
        <ChevronDown aria-hidden="true" className="size-4" />
      </button>
      <div id={id} hidden={!open} className="dp-set-folded">
        {children}
      </div>
    </>
  );
};

/** A setting with its own settings under it, while they do anything. */
export const ItemNode: React.FC<ItemNodeProps> = ({ item, env }) => {
  const showsChildren = useGeneralStore((s) =>
    hasActiveChildren(item, s.settings),
  );
  const isNeedMet = useGeneralStore(
    (s) => item.needs?.isMet(s.settings) ?? true,
  );

  const applies = useGeneralStore((s) => item.applies?.(s.settings) ?? true);

  if (!applies || !isNeedMet || (item.when && !item.when(env))) return null;

  const children =
    showsChildren &&
    item.children?.map((child) => (
      <ItemNode key={child.id} item={child} env={env} />
    ));
  const { foldKey } = item as Partial<ChoiceItem>;

  return (
    // What's new can link to it (`useSettingJump`).
    <div className="dp-set-row" data-setting={item.id}>
      <ItemControl item={item} />
      {children &&
        (foldKey ? (
          <Fold foldKey={foldKey}>{children}</Fold>
        ) : (
          <div className="dp-set-kids">{children}</div>
        ))}
    </div>
  );
};
