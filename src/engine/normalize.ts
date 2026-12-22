/** Normalizes typed text for comparison: case, spaces, typographic quotes, trailing punctuation. */
export function normalize(text: string): string {
  return text
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .trim();
}

/** Contractions with only one full form: written out the same way in answers and solutions. */
const UNAMBIGUOUS: [RegExp, string][] = [
  [/\bwon't\b/g, 'will not'],
  [/\bshan't\b/g, 'shall not'],
  [/\bcan't\b/g, 'cannot'],
  [/\bcan not\b/g, 'cannot'],
  [/\b(is|are|was|were|do|does|did|has|have|had|could|would|should|must|need|might|ought)n't\b/g, '$1 not'],
  [/\b(i)'m\b/g, '$1 am'],
  [/\b(you|we|they|who|what|there)'re\b/g, '$1 are'],
  [/\b(i|you|we|they|who|what|could|would|should|might|must)'ve\b/g, '$1 have'],
  [/\b(i|you|he|she|it|we|they|that|there|who|what)'ll\b/g, '$1 will'],
  [/\blet's\b/g, 'let us'],
];

/**
 * Lenient form of a typed answer: normalized, commas ignored and unambiguous contractions
 * written out (don't → do not, I'm → I am, can't → cannot…). `'s` and `'d` stay as typed.
 */
export function relaxed(text: string): string {
  let s = normalize(text).replace(/\s*,\s*/g, ' ');
  for (const [re, full] of UNAMBIGUOUS) s = s.replace(re, full);
  return s.replace(/\s+/g, ' ').trim();
}

const AMBIGUOUS: [RegExp, string[]][] = [
  [/^(he|she|it|that|there|here|what|who|where|how)'s$/, ['is', 'has']],
  [/^(i|you|he|she|it|we|they|there|who)'d$/, ['would', 'had']],
];

/**
 * The readings of a relaxed answer: a typed `'s` or `'d` after a pronoun can stand for either
 * full form (it's = it is / it has; I'd = I would / I had). Only the user's answer is expanded,
 * so a full form typed by the user must match the solution's meaning.
 */
export function readings(relaxedText: string): string[] {
  let out = [''];
  for (const word of relaxedText.split(' ')) {
    const amb = AMBIGUOUS.find(([re]) => re.test(word));
    const forms = amb ? [word, ...amb[1].map((v) => `${word.slice(0, word.indexOf("'"))} ${v}`)] : [word];
    out = out.flatMap((p) => forms.map((f) => (p ? `${p} ${f}` : f)));
    if (out.length > 64) out = out.slice(0, 64);
  }
  return out;
}

/**
 * True when a typed answer matches one of the accepted ones. Exact (normalized) matches always
 * count; a match that only ignores commas or contractions counts unless one of the known wrong
 * forms (the sentence to correct, the keys of `wrongReasons`) matches the same way, i.e. unless
 * the comma or the contraction is what the question tests. `exact` turns the lenient match off.
 */
export function matchesAnswer(
  answer: string,
  accepted: readonly string[],
  knownWrong: readonly string[] = [],
  exact = false,
): boolean {
  const a = normalize(answer);
  if (accepted.some((s) => normalize(s) === a)) return true;
  if (exact) return false;
  if (knownWrong.some((w) => normalize(w) === a)) return false;
  const targets = new Set(accepted.map(relaxed));
  if (!readings(relaxed(answer)).some((r) => targets.has(r))) return false;
  return !knownWrong.some((w) => readings(relaxed(w)).some((r) => targets.has(r)));
}
