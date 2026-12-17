// Data-driven world definitions for 9.0B multi-world progression.
// Keeps MP1 seed geography untouched while allowing curated worlds to change
// how environmental clues behave.

export const WORLD_2_CODE = 'MP1-7A3E4C91';

export const CURATED_WORLDS = [
  {
    code: WORLD_2_CODE,
    name: 'Mist Veil',
    rule: 'vapour',
    summary: 'Volcanic fronts condense mineral vapour along geode seams',
    toast: 'Mist Veil · Watch seams glow when volcanic fronts pass'
  }
];

const byCode = new Map(CURATED_WORLDS.map(w => [w.code, w]));

export function worldDef(code) {
  return byCode.get(code) || {
    code,
    name: null,
    rule: 'seepage',
    summary: 'Mineral seepage drains along open corridors toward geodes',
    toast: null
  };
}
