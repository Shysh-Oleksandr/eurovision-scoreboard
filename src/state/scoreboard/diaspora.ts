import diasporaPresetsRaw from '../../data/diasporaPresets.json';

import {
  AffinityMap,
  DiasporaPresetGroup,
  DiasporaSettings,
  PresetPair,
  ResolvedDiaspora,
  DIASPORA_JURY_SCALE,
  strengthToK,
} from './diasporaSettings';

/*
 * Diaspora / affinity layer for random-vote predefinition.
 *
 * A directed affinity affinity[from][to] on a -100..+100 scale biases how much a
 * voting country over- or under-votes a candidate, on top of the odds. It is a
 * realism layer, derived from 20+ years of real votes (see scripts/extractDiaspora.ts)
 * and curated into presets (scripts/curatePresets.ts -> src/data/diasporaPresets.json).
 *
 * Applied broadly, positive affinity flattens the board, so the engine also
 * bumps the televote beta by `betaTeleBoost` to keep the aggregate shape matched
 * to history — diaspora then only adds pair realism, never changes competitiveness.
 *
 * This module carries everything that needs the 46 KB presets JSON; the types,
 * defaults and pure settings helpers live in `./diasporaSettings` (re-exported
 * below) so the boot path can use them without pulling the JSON in.
 */

export * from './diasporaSettings';

type DiasporaPresets = {
  groups: DiasporaPresetGroup[];
  specialPairs: PresetPair[];
  rivalries: PresetPair[];
  broadPreset: { id: string; name: string; pairs: PresetPair[] };
};

export const diasporaPresets = diasporaPresetsRaw as unknown as DiasporaPresets;

// betaTeleBoost = BOOST_COEF * K * positiveAffinityLoad, clamped. Calibrated
// (scripts/calibrateDiaspora.ts) so the default config (groups + specials at
// K3) restores the televote Gini / max-median to the historical envelope.
const BOOST_COEF = 0.0019;
const MAX_BETA_TELE_BOOST = 1.2;

/**
 * Resolve the settings into a directed affinity map. Layering (later wins):
 * broad preset < groups < special pairs < custom blocs < user overrides.
 */
export const resolveAffinityMap = (s: DiasporaSettings): AffinityMap => {
  const map: AffinityMap = {};
  const set = (from: string, to: string, aff: number) => {
    if (from === to) return;
    (map[from] ??= {})[to] = aff;
  };

  if (!s.enabled) return map;

  if (s.useBroadPreset) {
    for (const p of diasporaPresets.broadPreset.pairs)
      set(p.from, p.to, p.affinity);
  }
  for (const g of diasporaPresets.groups) {
    if (!s.enabledGroupIds.includes(g.id)) continue;
    for (const p of g.pairs) set(p.from, p.to, p.affinity);
  }
  if (s.useSpecialPairs) {
    for (const p of diasporaPresets.specialPairs) set(p.from, p.to, p.affinity);
  }
  // Custom blocs sit above presets but below overrides, so a user's explicit
  // override still wins. `?? []` guards persisted state from before this field.
  for (const cg of s.customGroups ?? []) {
    if (!cg.enabled) continue;
    for (const a of cg.memberCodes) {
      for (const b of cg.memberCodes) set(a, b, cg.base); // set() skips a === b
    }
    for (const p of cg.pairs ?? []) set(p.from, p.to, p.affinity);
  }
  for (const o of s.overrides) set(o.from, o.to, o.affinity);

  return map;
};

// Total positive affinity mass (in units of 100) — proxy for how much the map
// flattens the board, so the beta compensation can scale with any config.
const positiveAffinityLoad = (map: AffinityMap): number => {
  let sum = 0;

  for (const from of Object.keys(map)) {
    for (const to of Object.keys(map[from])) {
      sum += Math.max(0, map[from][to]) / 100;
    }
  }

  return sum;
};

export const betaTeleBoostFor = (map: AffinityMap, k: number): number =>
  Math.min(MAX_BETA_TELE_BOOST, BOOST_COEF * k * positiveAffinityLoad(map));

/**
 * Resolve settings into everything the engine needs, or null when diaspora is
 * off / zero strength (engine then behaves exactly as before this feature).
 */
export const resolveDiaspora = (
  s: DiasporaSettings,
): ResolvedDiaspora | null => {
  if (!s.enabled || s.strength <= 0) return null;
  const affinity = resolveAffinityMap(s);
  const affinityK = strengthToK(s.strength);

  return {
    affinity,
    affinityK,
    juryScale: DIASPORA_JURY_SCALE,
    betaTeleBoost: betaTeleBoostFor(affinity, affinityK),
  };
};

/**
 * What the Relations screen shows: every relation the settings hold, with
 * every set that's on, as the votes would use them with relations turned on
 * (`now`), and the same without the fan's own changes (`base`: what a
 * changed vote "was"). Worked out, never stored.
 */
export const resolveShownAffinity = (
  s: DiasporaSettings,
): { now: AffinityMap; base: AffinityMap } => ({
  now: resolveAffinityMap({ ...s, enabled: true }),
  base: resolveAffinityMap({ ...s, enabled: true, overrides: [] }),
});
