import { ReactNode } from 'react';

import type { SettingChoice } from './choices';

import { Settings } from '@/state/generalStore';

/** A lucide-react icon (or any component accepting size/className). */
export type IconType = React.ComponentType<{
  size?: number;
  className?: string;
}>;

/** What this device can do: which settings it has. */
export interface SettingsEnv {
  hasThemeMusic: boolean;
  isNativeApp: boolean;
  /** A mouse or trackpad is the main pointer (keyboard shortcuts). */
  hasFinePointer: boolean;
  /** The app can change its Display size (src/native/displaySize.ts). */
  displaySizeSupported: boolean;
}

export type SettingsPredicate = (env: SettingsEnv) => boolean;

type BooleanSettingKey = {
  [K in keyof Settings]: Settings[K] extends boolean ? K : never;
}[keyof Settings];
type NumberSettingKey = {
  [K in keyof Settings]: Settings[K] extends number ? K : never;
}[keyof Settings];

/** The setting, and the option it has to be on. */
export interface SettingNeed {
  id: string;
  labelKey: string;
  optionKey: string;
  isMet: (settings: Settings) => boolean;
}

interface ItemBase {
  /** What links open (`useSettingJump`): never renamed, see `aliases`. */
  id: string;
  /** Ids of settings this one took in; links to them open it. */
  aliases?: string[];
  labelKey?: string;
  /** One line under the name, always in sight. */
  descKey?: string;
  when?: SettingsPredicate;
  /** Under another setting: whether it has anything to do right now. */
  applies?: (settings: Settings) => boolean;
  /** Another setting's choice without which this one does nothing. */
  needs?: SettingNeed;
  /**
   * Settings of this setting, under it: while a switch is on, or while
   * `childrenWhen` accepts a choice's value.
   */
  children?: SettingsItem[];
}

export interface SwitchItem extends ItemBase {
  kind: 'switch';
  labelKey: string;
  settingKey: BooleanSettingKey | 'officialThemeSound';
  /** What the setting holds when it isn't plainly true and false. */
  values?: { on: string | boolean; off: string | boolean };
  /** Runs after the user flips it (not when preferences load). */
  onChange?: (value: boolean) => void;
}

/** A label from messages, or as it is ("75%", a font's name). */
export type ChoiceOption = {
  value: string;
  /** While it's picked, in place of the item's own line. */
  descKey?: string;
  /** Under the name on a tile. */
  captionKey?: string;
  picture?: () => ReactNode;
} & ({ labelKey: string; label?: never } | { label: string; labelKey?: never });

/**
 * One of a few: `select` for long names or many, `segmented` when they're
 * short and few, `tiles` when it's about how something looks.
 */
export interface ChoiceItem extends ItemBase {
  kind: 'select' | 'segmented' | 'tiles';
  labelKey: string;
  choice: SettingChoice;
  options: () => ChoiceOption[];
  childrenWhen?: (value: string) => boolean;
  /** The children wait behind this line until it's pressed. */
  foldKey?: string;
  /** Plays what's picked. */
  preview?: (value: string) => ReactNode;
}

export interface SliderItem extends ItemBase {
  kind: 'slider';
  labelKey: string;
  settingKey: NumberSettingKey;
  min: number;
  max: number;
  step: number;
  /** The ends in words, for a value that means nothing as a number. */
  minLabelKey?: string;
  maxLabelKey?: string;
  /** The value as text ("10 s"), for one that does. */
  valueKey?: string;
}

export interface StepperItem extends ItemBase {
  kind: 'stepper';
  labelKey: string;
  settingKey: NumberSettingKey;
  min: number;
  max: number;
}

export interface CustomItem extends ItemBase {
  kind: 'custom';
  /** Message keys the search looks through. */
  searchTextKeys: string[];
  render: (ctx: { query: string }) => ReactNode;
}

export type SettingsItem =
  | SwitchItem
  | ChoiceItem
  | SliderItem
  | StepperItem
  | CustomItem;

/** A part of a group with a heading of its own (a moment of the show). */
export interface SettingsSection {
  id: string;
  titleKey?: string;
  items: SettingsItem[];
}

export interface Category {
  id: string;
  titleKey: string;
  icon: IconType;
  sections: SettingsSection[];
  /** Stays in sight over the settings while they scroll. */
  header?: () => ReactNode;
  when?: SettingsPredicate;
}
