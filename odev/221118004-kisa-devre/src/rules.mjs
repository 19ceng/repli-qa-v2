// Keyword layer. Each clip has groups of stems; a clip matches when every group has a hit.
// Stems are prefixes of normalized tokens (see guard.normalize); RegExps are tested as-is.

const ARTI = /^arti(s|y|n|$)/;
const EKSI = /^eksi(s|y|n|$)/;

export const RULES = {
  E01: [['pil', 'batarya', 'lipo'], [ARTI, EKSI, 'kisa']],
  E02: [[/^led/], ['direnc']],
  E03: [['kondansator', 'kapasitor'], ['ters']],
  E04: [[/^kus(lar|u|un|$)/], ['tel', 'kablo', 'hat', 'direk']],
  E05: [['seri'], ['lamba', 'ampul', 'son']],
  E06: [['paralel'], ['lamba', 'ampul', 'parlak']],
  E07: [['topraklam']],
  E08: [['trafo', 'transformator'], ['dogru', /^dc$/]],
  E09: [['sigorta', 'salter']],
  E10: [['kacak'], ['akim', 'role']],
  E11: [['faz'], ['toprag', 'notr', 'deg']],
  E12: [['aku'], ['ters']],
  E13: [['ince'], ['tel'], ['akim', 'buhar', 'eri']],
  E14: [['miknatis'], ['bobin']],
  E15: [['islak', 'su'], [/^el(le|im|in|ler\w*)?$/, 'dokun']],
  E16: [['lityum', 'lipo', 'pil', 'batarya'], ['del', 'civi', 'bicak', 'kes']],
  E17: [['pil', 'batarya', 'lipo', 'telefon'], ['sarj'], ['asiri', 'fazla', 'sis']],
  E18: [['ampul'], ['tel', 'flaman']],
  E19: [['aku'], ['kisa', ARTI, EKSI]],
  E20: [['floresan'], ['hat', 'gerilim', 'direk']],
  E21: [['faraday', 'kafes']],
  E22: [['kondansator', 'kapasitor'], ['dokun', 'carp', 'desarj', 'bosalt']],
  E23: [['uzatma']],
  E24: [[/^ac$/, 'alternatif'], [/^dc$/, 'dogru']],
  E25: [['patates', 'limon', 'meyve']],
  E27: [['yildirim', 'simsek']],
  E28: [['motor'], ['ters', 'yon']],
  E29: [['direnc'], ['guc', 'watt', 'fazla', 'patla']],
  E30: [['mikrodalga'], ['metal', 'catal', 'kasik', 'folyo', 'alumin']],
};

const hit = (toks, stem) =>
  toks.some((t) => (stem instanceof RegExp ? stem.test(t) : t.startsWith(stem)));

/** Returns the clip ids whose every group matches, most specific (most groups) first. */
export function matchRules(toks) {
  const matched = [];
  for (const [id, groups] of Object.entries(RULES)) {
    if (groups.every((g) => g.some((stem) => hit(toks, stem)))) matched.push({ id, size: groups.length });
  }
  return matched.sort((a, b) => b.size - a.size);
}

/** A single best match, or null when nothing or several equally specific rules match. */
export function keywordPick(toks) {
  const m = matchRules(toks);
  if (!m.length) return null;
  if (m.length > 1 && m[0].size === m[1].size) return null;
  return m[0].id;
}
