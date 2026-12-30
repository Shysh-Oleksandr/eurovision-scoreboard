import { useTranslations } from 'next-intl';
import React, { useId, useLayoutEffect, useMemo, useRef } from 'react';

import { useThemeDraft } from '../draft/ThemeDraftProvider';
import { usePreviewLook } from '../editor/PreviewLook';
import SectionGroup from '../editor/SectionGroup';

import AlsoUseFor from './AlsoUseFor';
import {
  COLOR_EXTRAS,
  COLOR_PARTS,
  COLOR_STATES,
  type ColorTarget,
  pairOf,
} from './boardColors';
import ColorEditor from './ColorEditor';
import ColorTable from './ColorTable';
import { colorOf, themePalette } from './themeColors';

import { paintValue, valueToHex } from '@/components/common/colorPicker/value';
import SegmentedTabs from '@/components/common/SegmentedTabs';

interface ColorsSectionProps {
  /** The part being coloured; none: the table. */
  target: ColorTarget | null;
  onTarget: (target: ColorTarget | null) => void;
  isPhone: boolean;
}

/** The names of what a colour is used for, for one line. */
const useUses = () => {
  const t = useTranslations('widgets.themes.editor.colors.uses');

  return (refs: readonly string[]): string => {
    const names = new Set<string>();

    refs.forEach((ref) => {
      for (const { parts } of COLOR_STATES) {
        for (const part of COLOR_PARTS) {
          const channel = parts[part]?.indexOf(ref as never) ?? -1;

          if (channel >= 0) {
            names.add(channel === 0 ? t(part) : t(`${part}Text`));

            return;
          }
        }
      }

      const extra = COLOR_EXTRAS.find(({ pair }) =>
        pair.includes(ref as never),
      );

      names.add(
        !extra
          ? t('animation')
          : extra.id === 'stripNext' || extra.id === 'stripOthers'
          ? t('strip')
          : t(extra.id),
      );
    });

    const text = [...names].join(', ');

    return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
  };
};

/** The section's scroller, back where it was once the picker closes. */
const useTableScroll = (isPickerOpen: boolean) => {
  const ref = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const wasOpenRef = useRef(isPickerOpen);

  useLayoutEffect(() => {
    const scroller = ref.current?.closest('.dp-te-section');

    if (!scroller || wasOpenRef.current === isPickerOpen) return;

    wasOpenRef.current = isPickerOpen;
    scroller.scrollTop = isPickerOpen ? 0 : offsetRef.current;
  }, [isPickerOpen]);

  return {
    ref,
    keep: () => {
      offsetRef.current =
        ref.current?.closest('.dp-te-section')?.scrollTop ?? 0;
    },
  };
};

/**
 * The board's colours, in two ways: a colour changed everywhere it's used,
 * and one part at a time, picked in the table or on the preview.
 */
const ColorsSection: React.FC<ColorsSectionProps> = ({
  target,
  onTarget,
  isPhone,
}) => {
  const t = useTranslations('widgets.themes.editor');
  const tc = useTranslations('widgets.themes.editor.colors');
  const id = useId();
  const look = usePreviewLook();
  const usesOf = useUses();
  const { ref, keep } = useTableScroll(!!target);
  const options = useThemeDraft((d) => d.options);
  const douzeOptions = useThemeDraft((d) => d.douzeOptions);
  // The look's colours are throttled, as the preview's.
  const { baseThemeYear, overrides } = look;
  const draft = useMemo(
    () => ({ baseThemeYear, overrides, options, douzeOptions }),
    [baseThemeYear, overrides, options, douzeOptions],
  );

  if (target) {
    const pair = pairOf(target);
    const channel = target.kind === 'palette' ? 0 : target.channel;
    const refs =
      target.kind === 'palette' ? target.refs : [pair![channel] ?? pair![0]];

    return (
      <div ref={ref}>
        <ColorEditor
          refs={refs}
          isPhone={isPhone}
          backLabel={t('sections.colors')}
          onBack={() => onTarget(null)}
          title={
            target.kind === 'cell'
              ? tc(`parts.${target.part}`)
              : target.kind === 'extra'
              ? tc(`extras.${target.id}`)
              : tc('usedIn', { count: refs.length })
          }
          subtitle={
            target.kind === 'cell' ? tc(`where.${target.state}`) : undefined
          }
          hint={target.kind === 'palette' ? usesOf(refs) : undefined}
          hasSwatches={target.kind !== 'palette'}
          switcher={
            target.kind !== 'palette' &&
            pair?.[1] && (
              <div className="dp-te-channel">
                <span id={`${id}-channel`} className="sr-only">
                  {tc('channel')}
                </span>
                <SegmentedTabs
                  className="flex"
                  fill
                  ariaLabelledBy={`${id}-channel`}
                  value={String(channel)}
                  onChange={(next) =>
                    onTarget({ ...target, channel: next === '1' ? 1 : 0 })
                  }
                  tabs={pair.map((key, index) => ({
                    value: String(index),
                    label: (
                      <span className="flex items-center justify-center gap-2">
                        <i
                          aria-hidden
                          className="dp-te-square"
                          style={{
                            background: paintValue(colorOf(draft, key!)),
                          }}
                        />
                        {tc(index === 0 ? 'background' : 'text')}
                      </span>
                    ),
                  }))}
                />
              </div>
            )
          }
        >
          {target.kind === 'cell' && (
            <AlsoUseFor
              key={`${target.state}-${target.part}-${channel}`}
              target={target}
              look={look}
            />
          )}
        </ColorEditor>
      </div>
    );
  }

  const pick = (next: ColorTarget) => {
    keep();
    onTarget(next);
  };

  return (
    <div ref={ref}>
      <SectionGroup title={tc('palette')} hint={tc('paletteHint')}>
        <div className="dp-te-palette">
          {themePalette(draft).map(({ value, refs }) => {
            const name = `${valueToHex(value) ?? tc('gradient')}, ${tc(
              'usedIn',
              { count: refs.length },
            )}`;

            return (
              <button
                key={refs[0]}
                type="button"
                aria-label={name}
                title={name}
                className="dp-te-color"
                onClick={() => pick({ kind: 'palette', refs })}
              >
                <i aria-hidden style={{ background: paintValue(value) }} />
              </button>
            );
          })}
        </div>
      </SectionGroup>
      <SectionGroup
        title={tc('parts.title')}
        hint={tc(isPhone ? 'partsHintPhone' : 'partsHint')}
        end={
          Object.keys(overrides).length > 0 && (
            <span className="dp-te-legend">{tc('changed')}</span>
          )
        }
      >
        <ColorTable draft={draft} look={look} onPick={pick} />
      </SectionGroup>
    </div>
  );
};

export default ColorsSection;
