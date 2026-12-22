import { matchesAnswer, normalize } from './normalize';
import type { ErrorSpotQuestion, PlaceWordQuestion, Question } from '../types';

export const GAP = '___';
const NO_ANSWER = 'No answer';

export function countGaps(text: string): number {
  return text.split(GAP).length - 1;
}

/** Replaces each `___` with the corresponding value (left as `___` when empty). */
export function fillGaps(text: string, values: readonly string[]): string {
  let i = 0;
  return text.replace(/___/g, () => values[i++] || GAP);
}

/** True for words that keep their capital letter inside a sentence ("I", "I'm"…). */
const alwaysCapital = (w: string) => /^I('|$)/.test(w);

const lowerFirst = (w: string) => (alwaysCapital(w) ? w : w.charAt(0).toLowerCase() + w.slice(1));
const upperFirst = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** The word to place, as shown before it is placed: lower case unless it is "I" (no hint that it starts the sentence). */
export function placeWordLabel(q: PlaceWordQuestion): string {
  return lowerFirst(q.word);
}

/**
 * The sentence of a place-word question with the word inserted at `pos`, with the capital letter
 * moved to the new first word: the placed word starts with a capital at position 0, and the old
 * first token loses its capital unless it is a name (`firstIsName`) or "I".
 */
export function placeWordTokens(q: PlaceWordQuestion, pos: number): string[] {
  const word = placeWordLabel(q);
  const tokens = q.tokens.slice();
  const startsSentence = /^[A-Z]/.test(tokens[0] ?? '');
  if (pos === 0) {
    if (startsSentence && !q.firstIsName) tokens[0] = lowerFirst(tokens[0]);
    return [upperFirst(word), ...tokens];
  }
  if (!startsSentence && tokens.length) tokens[0] = upperFirst(tokens[0]);
  tokens.splice(pos, 0, word);
  return tokens;
}

function insertAt(q: PlaceWordQuestion, pos: number): string {
  return placeWordTokens(q, pos).join(' ');
}

/** Keys of `wrongReasons` that are typed wrong answers (gap prefix `<n>:` removed for gap `gap`). */
function wrongTexts(q: Question, gap?: number): string[] {
  return Object.keys(q.wrongReasons ?? {}).flatMap((k) => {
    const m = /^(\d+):(.*)$/.exec(k);
    if (!m) return [k];
    return gap === undefined || Number(m[1]) === gap ? [m[2]] : [];
  });
}

/** Wrong answers the question already names: the sentence to correct and the `wrongReasons` keys. */
function knownWrong(q: Question): string[] {
  return q.type === 'error-correct' && q.wrong ? [q.wrong, ...wrongTexts(q)] : wrongTexts(q);
}

/** The `delete it` form of `fix`: an error-spot whose correction is to remove the word. */
export const isDeletion = (q: ErrorSpotQuestion) => q.fix.trim() === '';

const isNum = (a: unknown): a is number => typeof a === 'number';
const strs = (a: unknown): string[] => (Array.isArray(a) ? (a as string[]) : []);

/** True when the user has completed the whole question. */
export function isAnswered(q: Question, a: unknown): boolean {
  switch (q.type) {
    case 'multiple-choice':
    case 'verb-form':
    case 'odd-one-out':
    case 'sentence-choice':
    case 'place-word':
    case 'error-spot':
      return isNum(a);
    case 'fill-blank':
    case 'verb-conjugate':
    case 'word-bank': {
      const v = strs(a);
      return Array.from({ length: countGaps(q.text) }, (_, i) => v[i]).every((s) => !!s && s.trim() !== '');
    }
    case 'word-order':
      return strs(a).length === q.words.length;
    case 'error-correct':
    case 'transform':
      return typeof a === 'string' && a.trim() !== '';
    case 'true-false':
      return Array.isArray(a) && q.statements.every((_, i) => typeof a[i] === 'boolean');
    case 'reading-mc':
      return Array.isArray(a) && q.items.every((_, i) => isNum(a[i]));
    case 'match-pairs': {
      const m = (a ?? {}) as Record<string, string>;
      return q.pairs.every((p) => !!m[p.left]);
    }
  }
}

export function gradeQuestion(q: Question, a: unknown): boolean {
  if (!isAnswered(q, a)) return false;
  switch (q.type) {
    case 'multiple-choice':
    case 'verb-form':
    case 'odd-one-out':
    case 'sentence-choice':
      return a === q.correct;
    case 'place-word':
      return q.correctPositions.includes(a as number);
    case 'error-spot':
      return a === q.wrongIndex;
    case 'fill-blank':
    case 'verb-conjugate': {
      const v = strs(a);
      return q.answers.every((acc, i) => matchesAnswer(v[i] ?? '', acc, wrongTexts(q, i), q.exactMatch));
    }
    case 'word-bank': {
      const v = strs(a);
      return q.answers.every((ans, i) => normalize(ans) === normalize(v[i] ?? ''));
    }
    case 'word-order': {
      return matchesAnswer(
        strs(a).join(' '),
        q.solutions.map((s) => s.join(' ')),
        knownWrong(q),
        q.exactMatch,
      );
    }
    case 'error-correct':
    case 'transform':
      return matchesAnswer(a as string, q.solutions, knownWrong(q), q.exactMatch);
    case 'true-false':
      return q.statements.every((s, i) => (a as boolean[])[i] === s.answer);
    case 'reading-mc':
      return q.items.every((it, i) => (a as number[])[i] === it.correct);
    case 'match-pairs': {
      const m = a as Record<string, string>;
      return q.pairs.every((p) => m[p.left] === p.right);
    }
  }
}

/** Human-readable text of the user's answer (partial answers included). */
export function formatAnswer(q: Question, a: unknown): string {
  switch (q.type) {
    case 'multiple-choice':
    case 'verb-form':
    case 'odd-one-out':
    case 'sentence-choice':
      return isNum(a) ? q.options[a] : NO_ANSWER;
    case 'place-word':
      return isNum(a) ? insertAt(q, a) : NO_ANSWER;
    case 'error-spot':
      return isNum(a) ? `"${q.tokens[a]}"` : NO_ANSWER;
    case 'fill-blank':
    case 'verb-conjugate':
    case 'word-bank': {
      const v = strs(a);
      return v.some(Boolean) ? fillGaps(q.text, v) : NO_ANSWER;
    }
    case 'word-order':
      return strs(a).length ? strs(a).join(' ') : NO_ANSWER;
    case 'error-correct':
    case 'transform':
      return typeof a === 'string' && a.trim() ? a : NO_ANSWER;
    case 'true-false': {
      const v = (Array.isArray(a) ? a : []) as (boolean | undefined)[];
      if (!v.some((x) => typeof x === 'boolean')) return NO_ANSWER;
      return q.statements.map((_, i) => `${i + 1}. ${v[i] === undefined ? '—' : v[i] ? 'True' : 'False'}`).join('; ');
    }
    case 'reading-mc': {
      const v = (Array.isArray(a) ? a : []) as (number | undefined)[];
      if (!v.some(isNum)) return NO_ANSWER;
      return q.items.map((it, i) => `${i + 1}. ${isNum(v[i]) ? it.options[v[i]] : '—'}`).join('; ');
    }
    case 'match-pairs': {
      const m = (a ?? {}) as Record<string, string>;
      if (!q.pairs.some((p) => m[p.left])) return NO_ANSWER;
      return q.pairs.map((p) => `${p.left} – ${m[p.left] || '—'}`).join('; ');
    }
  }
}

/** Human-readable text of the correct answer. */
export function formatSolution(q: Question): string {
  switch (q.type) {
    case 'multiple-choice':
    case 'verb-form':
    case 'odd-one-out':
    case 'sentence-choice':
      return q.options[q.correct];
    case 'place-word':
      return insertAt(q, q.correctPositions[0]);
    case 'error-spot':
      return isDeletion(q)
        ? `"${q.tokens[q.wrongIndex]}" should be removed`
        : `"${q.tokens[q.wrongIndex]}" should be "${q.fix}"`;
    case 'fill-blank':
    case 'verb-conjugate':
      return fillGaps(
        q.text,
        q.answers.map((a) => a[0]),
      );
    case 'word-bank':
      return fillGaps(q.text, q.answers);
    case 'word-order':
      return q.solutions[0].join(' ');
    case 'error-correct':
    case 'transform':
      return q.solutions[0];
    case 'true-false':
      return q.statements.map((s, i) => `${i + 1}. ${s.answer ? 'True' : 'False'}`).join('; ');
    case 'reading-mc':
      return q.items.map((it, i) => `${i + 1}. ${it.options[it.correct]}`).join('; ');
    case 'match-pairs':
      return q.pairs.map((p) => `${p.left} – ${p.right}`).join('; ');
  }
}

type GapQuestionLike = Extract<Question, { type: 'fill-blank' | 'verb-conjugate' | 'word-bank' }>;

/** Indexes of the gaps that were filled in but wrongly. */
function wrongGapIndexes(q: GapQuestionLike, a: unknown): number[] {
  const v = strs(a);
  const wrong: number[] = [];
  for (let i = 0; i < countGaps(q.text); i++) {
    if (!v[i] || v[i].trim() === '') continue;
    const accepted = q.type === 'word-bank' ? [q.answers[i]] : q.answers[i];
    if (!matchesAnswer(v[i], accepted, wrongTexts(q, i), q.exactMatch)) wrong.push(i);
  }
  return wrong;
}

/** Keys to look up in `wrongReasons` for the given answer (non-gap types). */
function wrongKeys(q: Question, a: unknown): string[] {
  switch (q.type) {
    case 'multiple-choice':
    case 'verb-form':
    case 'odd-one-out':
    case 'sentence-choice':
    case 'place-word':
    case 'error-spot':
      return isNum(a) ? [String(a)] : [];
    case 'word-order':
      return [normalize(strs(a).join(' '))];
    case 'error-correct':
    case 'transform':
      return typeof a === 'string' ? [normalize(a)] : [];
    default:
      return [];
  }
}

/**
 * The specific "why it's wrong" text written for this answer, if the question has one.
 * For gaps the keys are `word` or `<gap index>:word` (index starts at 0).
 */
export function wrongReasonFor(q: Question, a: unknown): string | undefined {
  if (!q.wrongReasons) return undefined;
  const table = Object.fromEntries(Object.entries(q.wrongReasons).map(([k, v]) => [normalize(k), v]));
  if (q.type === 'fill-blank' || q.type === 'verb-conjugate' || q.type === 'word-bank') {
    const v = strs(a);
    const reasons: string[] = [];
    for (const i of wrongGapIndexes(q, a)) {
      const w = normalize(v[i]);
      const r = table[`${i}:${w}`] ?? table[w];
      if (r && !reasons.includes(r)) reasons.push(r);
    }
    return reasons.length ? reasons.join(' ') : undefined;
  }
  for (const key of wrongKeys(q, a)) {
    if (table[key]) return table[key];
  }
  return undefined;
}

/** A generic but specific-to-the-answer explanation, used when the question has no `wrongReasons` match. */
export function fallbackReason(q: Question, a: unknown): string {
  switch (q.type) {
    case 'multiple-choice':
    case 'verb-form':
    case 'odd-one-out':
    case 'sentence-choice':
      return isNum(a) ? `"${q.options[a]}" does not fit here.` : '';
    case 'place-word':
      return `"${placeWordLabel(q)}" does not belong in that position.`;
    case 'error-spot':
      return isNum(a) ? `"${q.tokens[a]}" is correct in this sentence. The mistake is "${q.tokens[q.wrongIndex]}".` : '';
    case 'fill-blank':
    case 'verb-conjugate':
    case 'word-bank': {
      const v = strs(a);
      return wrongGapIndexes(q, a)
        .map((i) => `"${v[i]}" does not fit in gap ${i + 1}.`)
        .join(' ');
    }
    case 'word-order':
      return 'The words are not in the right order for this sentence.';
    case 'error-correct':
    case 'transform':
      return `"${typeof a === 'string' ? a.trim() : ''}" is not a correct answer here.`;
    case 'true-false': {
      const v = (Array.isArray(a) ? a : []) as unknown[];
      return q.statements
        .map((s, i) =>
          typeof v[i] !== 'boolean'
            ? `Statement ${i + 1} has no answer.`
            : v[i] !== s.answer
              ? `Statement ${i + 1} is ${s.answer ? 'true' : 'false'} according to the text.`
              : '',
        )
        .filter(Boolean)
        .join(' ');
    }
    case 'reading-mc': {
      const v = (Array.isArray(a) ? a : []) as unknown[];
      return q.items
        .map((it, i) =>
          !isNum(v[i])
            ? `Question ${i + 1} has no answer.`
            : v[i] !== it.correct
              ? `Question ${i + 1}: the text supports "${it.options[it.correct]}".`
              : '',
        )
        .filter(Boolean)
        .join(' ');
    }
    case 'match-pairs': {
      const m = (a ?? {}) as Record<string, string>;
      return q.pairs
        .filter((p) => m[p.left] !== p.right)
        .map((p) => (m[p.left] ? `"${p.left}" matches "${p.right}", not "${m[p.left]}".` : `"${p.left}" has no match.`))
        .join(' ');
    }
  }
}

/** Why the answer is wrong: the specific reason if available, otherwise a generic one. */
export function explainWrong(q: Question, a: unknown): string {
  return wrongReasonFor(q, a) ?? (fallbackReason(q, a) || "Your answer doesn't match the rule below.");
}
