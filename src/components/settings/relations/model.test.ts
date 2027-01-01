import { describe, expect, it } from 'vitest';

import {
  affinityWord,
  blocValue,
  builtInOf,
  builtInPatch,
  changedVotes,
  defaultsPatch,
  firstCountry,
  formatAffinity,
  isChanged,
  keepsPair,
  ownBloc,
  presetBloc,
  relatedCodes,
  withBlocPair,
} from './model';

import {
  DEFAULT_DIASPORA_SETTINGS,
  DiasporaCustomGroup,
  diasporaPresets,
  DiasporaSettings,
  resolveAffinityMap,
  resolveShownAffinity,
} from '@/state/scoreboard/diaspora';

const settings = (patch: Partial<DiasporaSettings> = {}): DiasporaSettings => ({
  ...DEFAULT_DIASPORA_SETTINGS,
  ...patch,
});
const own = (
  patch: Partial<DiasporaCustomGroup> = {},
): DiasporaCustomGroup => ({
  id: 'mine',
  name: 'Adriatic',
  memberCodes: ['HR', 'IT', 'AL'],
  base: 55,
  enabled: true,
  pairs: [],
  ...patch,
});
const asIs = (code: string) => code;

describe('words', () => {
  it('splits both sides in three, with nothing in the middle', () => {
    expect([100, 67, 66, 34, 33, 1, 0].map(affinityWord)).toEqual([
      'muchMore',
      'muchMore',
      'more',
      'more',
      'bitMore',
      'bitMore',
      'none',
    ]);
    expect([-1, -33, -34, -66, -67, -100].map(affinityWord)).toEqual([
      'bitLess',
      'bitLess',
      'less',
      'less',
      'muchLess',
      'muchLess',
    ]);
    expect([40, 0, -85].map(formatAffinity)).toEqual(['+40', '0', '−85']);
  });
});

describe('the built-in relations as one choice', () => {
  it('reads every stored combination and writes the same three fields', () => {
    expect(builtInOf(settings())).toBe('main');
    expect(builtInOf(settings({ enabledGroupIds: [] }))).toBe('main');
    expect(builtInOf(settings({ useSpecialPairs: false }))).toBe('main');
    expect(
      builtInOf(settings({ enabledGroupIds: [], useSpecialPairs: false })),
    ).toBe('none');
    expect(builtInOf(settings({ useBroadPreset: true }))).toBe('all');

    (['main', 'all', 'none'] as const).forEach((choice) =>
      expect(builtInOf(settings(builtInPatch(choice)))).toBe(choice),
    );
    expect(settings(builtInPatch('main'))).toEqual(DEFAULT_DIASPORA_SETTINGS);
  });
});

describe('what is shown', () => {
  it('has every relation in effect, the historical ones too', () => {
    const main = resolveShownAffinity(settings());
    const all = resolveShownAffinity(settings({ useBroadPreset: true }));

    expect(relatedCodes(main.now, 'ES', asIs)).toEqual([]);
    expect(relatedCodes(all.now, 'ES', asIs)).toEqual(
      expect.arrayContaining(['PT', 'BG', 'FR']),
    );
  });

  it('is what the votes use, also while relations are off', () => {
    const d = settings({
      overrides: [{ from: 'GR', to: 'CY', affinity: 20 }],
    });

    expect(resolveShownAffinity(d).now).toEqual(resolveAffinityMap(d));
    expect(resolveShownAffinity({ ...d, enabled: false })).toEqual(
      resolveShownAffinity(d),
    );
    expect(resolveShownAffinity(d).base.GR.CY).toBe(100);
  });

  it('puts friends first and rivals last, by what the country gives', () => {
    const { now } = resolveShownAffinity(settings());

    expect(relatedCodes(now, 'CY', asIs)).toEqual(['GR', 'AM', 'TR']);
  });

  it('opens on Greece, or on who has the most relations there', () => {
    const { now } = resolveShownAffinity(settings());

    expect(firstCountry(now, [])).toBe('GR');
    expect(firstCountry(now, ['SE', 'GR'])).toBe('GR');
    expect(firstCountry(now, ['ES', 'SE'])).toBe('SE');
  });
});

describe('changes', () => {
  it('counts only those that make a difference', () => {
    const d = settings({
      overrides: [
        { from: 'GR', to: 'CY', affinity: 100 },
        { from: 'CY', to: 'GR', affinity: 0 },
      ],
    });

    expect(changedVotes(d.overrides, resolveShownAffinity(d).base)).toEqual([
      { from: 'CY', to: 'GR', affinity: 0 },
    ]);
  });

  it('goes back to the defaults, without the fan’s blocs or the switch', () => {
    const d = settings({
      enabled: false,
      strength: 20,
      useBroadPreset: true,
      enabledGroupIds: ['nordic'],
      overrides: [{ from: 'GR', to: 'CY', affinity: 0 }],
      customGroups: [own()],
    });

    expect(isChanged(d, 1)).toBe(true);
    expect({ ...d, ...defaultsPatch() }).toEqual(
      settings({ enabled: false, customGroups: [own()] }),
    );
    expect(isChanged(settings({ customGroups: [own()] }), 0)).toBe(false);
    expect(isChanged(settings({ enabledGroupIds: [] }), 0)).toBe(true);
  });
});

describe('blocs', () => {
  const pair = { from: 'HR', to: 'AL' };

  it('keeps a pair’s own value only while it differs from the bloc’s', () => {
    const changed = withBlocPair(own(), pair, -80);

    expect(changed).toEqual([{ ...pair, affinity: -80 }]);
    expect(blocValue(ownBloc(own({ pairs: changed })), pair)).toBe(-80);
    expect(withBlocPair(own({ pairs: changed }), pair, 55)).toEqual([]);
    expect(blocValue(ownBloc(own()), pair)).toBe(55);
  });

  it('reads a built-in bloc from the presets', () => {
    const baltic = diasporaPresets.groups.find((g) => g.id === 'baltic')!;
    const [first] = baltic.pairs;

    expect(blocValue(presetBloc(baltic, []), first)).toBe(first.affinity);
    expect(presetBloc(baltic, []).isOn).toBe(false);
  });

  it('changes the bloc only where the bloc decides', () => {
    const bloc = ownBloc(own());

    expect(keepsPair(bloc, pair, settings({ customGroups: [own()] }))).toBe(
      true,
    );
    // A later bloc with both countries wins over it.
    expect(
      keepsPair(
        bloc,
        pair,
        settings({ customGroups: [own(), own({ id: 'later' })] }),
      ),
    ).toBe(false);
    // So does a change of the fan's.
    expect(
      keepsPair(
        bloc,
        pair,
        settings({
          customGroups: [own()],
          overrides: [{ ...pair, affinity: 10 }],
        }),
      ),
    ).toBe(false);
    expect(
      keepsPair(presetBloc(diasporaPresets.groups[0], []), pair, settings()),
    ).toBe(false);
  });
});
