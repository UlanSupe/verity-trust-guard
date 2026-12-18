import { ATTRIBUTE_SYNONYMS, HISTORY, normalizeValue, registryRows, rowsInForce } from './facts';
import type { ParsedPage } from '../types';

/** A registry value that a newer row replaced: what may still be promised in pages and customer replies. */
export type Superseded = { fact: string; attribute: string; applies: string; oldValue: string; newValue: string; since: string | null; owner: string };

/** Per fact and audience in force at `now`: each earlier row with another value. */
export function supersededRows(parsed: ParsedPage, now: Date): Superseded[] {
  const rows = registryRows(parsed);
  return rowsInForce(rows, now).flatMap((cur) => rows
    .filter((r) => r !== cur && r.subject === cur.subject && r.attribute === cur.attribute && r.at < cur.at
      && normalizeValue(r.value) !== normalizeValue(cur.value))
    .map((r) => ({ fact: cur.fact, attribute: cur.attribute, applies: cur.applies, oldValue: r.value, newValue: cur.value, since: cur.from || null, owner: cur.owner })));
}

/** Words a customer reply uses for the fact (a reply rarely says "refund window"). */
export const SPOKEN: Record<string, RegExp> = {
  'refund window': /\b(refunds?|return|returns|money-back)\b/i,
  'discount cap': /\bdiscounts?\b/i,
  'response sla': /\b(respond|response|reply|replies|get back)\b/i,
  'resolution sla': /\b(resolve|resolution|fix)\b/i,
  price: /\b(price|priced|costs?|per month|\/month)\b/i,
  pto: /\b(pto|vacation|leave|time off|holiday)\b/i,
  'notice period': /\bnotice\b/i,
  'payment terms': /\b(net|payment|invoice)\b/i,
  'trial length': /\btrial\b/i,
};
/** Words to search Jira for (JQL text ~): the everyday words of SPOKEN, letters only. */
const SEARCH: Record<string, string[]> = {
  'refund window': ['refund', 'return'], 'discount cap': ['discount'], 'response sla': ['respond', 'response'],
  'resolution sla': ['resolve', 'resolution'], price: ['price', 'cost'], pto: ['vacation', 'leave'], 'notice period': ['notice'],
  'payment terms': ['payment', 'invoice'], 'trial length': ['trial'],
};
export const searchWords = (attribute: string): string[] => SEARCH[attribute] ?? attribute.split(/[^a-z]+/).filter((w) => w.length >= 3);

// Time it takes, not the window a customer has ("refunds are processed within 30 days").
export const PROCESSING = /\b(processed|processing|to process|takes?|arrive|appear|reflect|posted)\b/i;
export const VALUES = /[$€£]\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:%|(?:usd|eur|gbp)\b)|\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|thirty)[\s-]?(?:calendar |business )?(?:days?|hours?|hrs?|h|weeks?|months?)\b/gi;

/** Sentences of `text` that state `oldValue` for `attribute`: the fact's words and the value in one sentence, not history. */
export function mentions(text: string, attribute: string, oldValue: string): string[] {
  const words = SPOKEN[attribute] ?? new RegExp(`\\b(${[attribute, ...(ATTRIBUTE_SYNONYMS[attribute] ?? [])].join('|')})\\b`, 'i');
  const target = normalizeValue(oldValue);
  return text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s && words.test(s) && !HISTORY.test(s)
    && !(attribute === 'refund window' && PROCESSING.test(s))
    && (s.match(VALUES) ?? []).some((v) => normalizeValue(v) === target));
}

export type When = 'promised-before' | 'after-change' | 'unknown';
/** A reply sent before the change was a promise to keep; after it, an error to correct. */
export const classify = (createdAt: Date, since: string | null): When =>
  (since == null ? 'unknown' : createdAt.getTime() < Date.parse(since) ? 'promised-before' : 'after-change');

/** Text a person may send to correct a reply made after the change (never sent by Verity). */
export const correctionDraft = (s: Superseded, when: When): string | null => (when !== 'after-change' ? null
  : `A correction to our earlier reply: the ${s.fact.toLowerCase()}${s.applies ? ` for ${s.applies}` : ''} is ${s.newValue}${s.since ? ` (since ${s.since})` : ''}, not ${s.oldValue}. Sorry for the confusion.`);
