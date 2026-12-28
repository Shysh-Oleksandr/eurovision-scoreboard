import React from 'react';

import {
  SegmentedItem,
  SelectItem,
  SettingsEnv,
  SettingsItem,
  SwitchItem,
} from './model/types';
import { FieldRow } from './rows/FieldRow';
import { Note } from './rows/Note';
import { SegmentedRow } from './rows/SegmentedRow';
import { SelectRow } from './rows/SelectRow';
import { SliderRow } from './rows/SliderRow';
import { Subhead } from './rows/Subhead';
import { SwitchRow } from './rows/SwitchRow';
import { TwoCol } from './rows/TwoCol';

import { useGeneralStore } from '@/state/generalStore';

interface ItemProps {
  item: SettingsItem;
  query?: string;
}

/** A row that What's new can link to (`useSettingJump`). */
const LinkableRow: React.FC<{ id: string; children: React.ReactNode }> = ({
  id,
  children,
}) => (
  <div className="dp-set-row" data-setting={id}>
    {children}
  </div>
);

/** Renders a single item's control row — no conditional children, no env gating. */
export const ItemControl: React.FC<ItemProps> = ({ item, query }) => {
  switch (item.kind) {
    case 'switch':
      return (
        <LinkableRow id={item.id}>
          <SwitchRow item={item} query={query} />
        </LinkableRow>
      );
    case 'select':
      return (
        <LinkableRow id={item.id}>
          <SelectRow item={item} />
        </LinkableRow>
      );
    case 'segmented':
      return (
        <LinkableRow id={item.id}>
          <SegmentedRow item={item} />
        </LinkableRow>
      );
    case 'slider':
      return <SliderRow item={item} />;
    case 'field':
      return <FieldRow item={item} query={query} />;
    case 'twocol':
      return <TwoCol item={item} query={query} />;
    case 'subhead':
      return <Subhead item={item} />;
    case 'note':
      return <Note item={item} />;
    case 'custom':
      return <>{item.render({ query: query ?? '' })}</>;
    default:
      return null;
  }
};

const ChildItems: React.FC<{
  items: SettingsItem[];
  env: SettingsEnv;
  query?: string;
}> = ({ items, env, query }) => (
  <div className="ml-3 flex flex-col border-l-2 border-solid border-primary-700 pl-3.5">
    {items.map((child) => (
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      <ItemNode key={child.id} item={child} env={env} query={query} />
    ))}
  </div>
);

/** A segmented or select row with rows of its own under some of its values. */
const ChoiceWithChildren: React.FC<{
  item: SegmentedItem | SelectItem;
  env: SettingsEnv;
  query?: string;
}> = ({ item, env, query }) => {
  const value = useGeneralStore((s) => s.settings[item.settingKey]) as string;
  const showChildren = item.childrenWhen ? item.childrenWhen(value) : true;

  return (
    <>
      <ItemControl item={item} query={query} />
      {showChildren && item.children && item.children.length > 0 && (
        <ChildItems items={item.children} env={env} query={query} />
      )}
    </>
  );
};

const SwitchWithChildren: React.FC<{
  item: SwitchItem;
  env: SettingsEnv;
  query?: string;
}> = ({ item, env, query }) => {
  const on = useGeneralStore((s) => s.settings[item.settingKey]) as boolean;

  return (
    <>
      <ItemControl item={item} query={query} />
      {on && item.children && item.children.length > 0 && (
        <ChildItems items={item.children} env={env} query={query} />
      )}
    </>
  );
};

interface ItemNodeProps {
  item: SettingsItem;
  env: SettingsEnv;
  query?: string;
}

/**
 * Normal-mode renderer: applies env-based visibility, then renders the control and
 * (for switches) its conditional children indented when the switch is on.
 */
export const ItemNode: React.FC<ItemNodeProps> = ({ item, env, query }) => {
  if (item.when && !item.when(env)) return null;

  if (item.kind === 'switch' && item.children && item.children.length > 0) {
    return <SwitchWithChildren item={item} env={env} query={query} />;
  }
  if (
    (item.kind === 'segmented' || item.kind === 'select') &&
    item.children &&
    item.children.length > 0
  ) {
    return <ChoiceWithChildren item={item} env={env} query={query} />;
  }

  return <ItemControl item={item} query={query} />;
};
