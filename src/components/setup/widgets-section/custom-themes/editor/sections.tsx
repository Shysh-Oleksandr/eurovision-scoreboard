import {
  CirclePlay,
  Image,
  type LucideIcon,
  Palette,
  Rows3,
  Type,
  Volume2,
} from 'lucide-react';

/** The editor's sections, in the header's order, with the dock's icons. */
const SECTION_ICONS = {
  look: Image,
  rows: Rows3,
  colors: Palette,
  fonts: Type,
  animations: CirclePlay,
  sound: Volume2,
} as const satisfies Record<string, LucideIcon>;

export type EditorSection = keyof typeof SECTION_ICONS;

export const EDITOR_SECTIONS = Object.entries(SECTION_ICONS).map(
  ([value, Icon]) => ({
    value: value as EditorSection,
    icon: <Icon className="size-[19px]" aria-hidden />,
  }),
);
