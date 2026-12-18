import { HISTORY, normalizeValue, type RegistryRow } from './facts';
import { PROCESSING, SPOKEN, VALUES } from './recall';

/** A registry fact that a work item states with another value. */
export type Mismatch = { fact: string; attribute: string; applies: string; approved: string; stated: string; owner: string; from: string; excerpt: string; why?: string };

/** Limits and prices belong to the deal guard: a smaller discount than the cap is not a mismatch. */
const DEAL = new Set(['discount cap', 'price']);
/** A work item is any text, often technical: words narrower than Fact Recall's, so "return the offset" or "back from
 *  vacation in 2 weeks" never reads as a refund window or a leave allowance. */
export const STRICT: Record<string, RegExp> = {
  'refund window': /\b(refunds?|money-back|return (?:it|them|the (?:item|order|product|purchase)|items|orders|products|purchases))\b/i,
  pto: /\b(pto|paid time off|annual leave|vacation days|holiday allowance|leave allowance|days? of (?:paid )?(?:leave|vacation|holiday))\b/i,
  'resolution sla': /\b(resolve|resolution)\b/i,
};
/** Time that has passed ("after 20 days", "3 days ago", "it has been 40 days"), not a promised window. */
const ELAPSED_BEFORE = /\b(after|since|past|waited|been|took)\s+(?:\w+\s+)?$/i;
const ELAPSED_AFTER = /^\s*(ago|later|late|after)\b/i;
export const statedIn = (s: string) => [...s.matchAll(VALUES)]
  .filter((m) => !ELAPSED_BEFORE.test(s.slice(Math.max(0, m.index! - 25), m.index)) && !ELAPSED_AFTER.test(s.slice(m.index! + m[0].length)))
  .map((m) => m[0]);
export const unit = (v: string) => normalizeValue(v).replace(/[\d.,\s]+/g, '');
export const named = (s: string, applies: string) => new RegExp(`\\b${applies.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(s);

/**
 * For each registry fact in force: the first sentence of `text` that states it with another value of the same unit.
 * The same words as Fact Recall decide that a sentence is about the fact; history, processing time and sentences that
 * also give the approved value say nothing. A per-plan fact counts only when the sentence names its plan.
 */
export function factMismatches(text: string, rows: RegistryRow[]): Mismatch[] {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s && !HISTORY.test(s));
  return rows.flatMap((r) => {
    const words = STRICT[r.attribute] ?? SPOKEN[r.attribute];
    if (!words || DEAL.has(r.attribute)) return [];
    const perPlan = rows.some((o) => o !== r && o.attribute === r.attribute && o.subject === r.subject && o.applies !== r.applies);
    const approved = normalizeValue(r.value);
    for (const s of sentences) {
      if (!words.test(s) || (r.attribute === 'refund window' && PROCESSING.test(s))) continue;
      if ((r.applies || perPlan) && !(r.applies && named(s, r.applies))) continue;
      const values = statedIn(s).filter((v) => unit(v) === unit(r.value));
      if (!values.length || values.some((v) => normalizeValue(v) === approved)) continue;
      return [{ fact: r.fact, attribute: r.attribute, applies: r.applies, approved: r.value, stated: values[0].trim(), owner: r.owner, from: r.from, excerpt: s.slice(0, 200), ...(r.why ? { why: r.why } : {}) }];
    }
    return [];
  });
}
