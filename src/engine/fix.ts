import { extractFacts, MAX_VALUE, normalizeValue } from './facts';
import { parsePage } from './parse';

export type FixPlan = { before: string; after: string; storage: string };
type Target = { subject: string; attribute: string; value: string };

const UNSAFE = /[\n\r]|\]\]>/;
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inCdata = (storage: string, i: number) => storage.lastIndexOf('<![CDATA[', i) > storage.lastIndexOf(']]>', i);
/** How a value can be written in storage: raw (code macros) or escaped, with spaces as &nbsp; and quotes as &quot;. */
const forms = (v: string) =>
  [...new Set([v, ...[' ', '&nbsp;', '&#160;'].flatMap((sp) => ['"', '&quot;'].map((q) => esc(v).replace(/ /g, sp).replace(/"/g, q)))])];

/** Facts from tables, label lines and code macros only: prose is never fixed, and a prose change counts as no change. */
const structured = (storage: string, title: string) => extractFacts({ ...parsePage(storage), text: '' }, title);
/** The markup of the cell, paragraph, list item or code line around index i. */
function elementAround(storage: string, i: number): string {
  if (inCdata(storage, i)) {
    const from = storage.lastIndexOf('\n', i) + 1, to = storage.indexOf('\n', i);
    return storage.slice(from, to < 0 ? undefined : to);
  }
  const open = Math.max(...['<td', '<th', '<p>', '<p ', '<li'].map((t) => storage.lastIndexOf(t, i)));
  if (open < 0) return storage;
  const tag = storage.slice(open + 1, open + 3).replace(/[\s>]/g, '');
  const close = storage.indexOf(`</${tag}>`, i);
  return storage.slice(open, close < 0 ? undefined : close);
}

const keys = (facts: { subject: string; attribute: string; normValue: string }[]) =>
  facts.map((f) => `${f.subject}|${f.attribute}|${f.normValue}`).sort();

/**
 * The one occurrence of the stale value whose replacement changes exactly this fact and nothing else, so a value
 * repeated in another row, in prose or in markup is never touched. More than one or none: null (no button).
 * ponytail: one re-parse per occurrence of the old value; fine for a page, slow only for a value that occurs thousands of times.
 */
export function planFix(storage: string, title: string, fact: Target, newValue: string): FixPlan | null {
  const old = fact.value;
  if (!old || !newValue.trim() || newValue.length > MAX_VALUE || UNSAFE.test(newValue) || UNSAFE.test(old)) return null;
  const was = structured(storage, title);
  const target = `${fact.subject}|${fact.attribute}|`;
  const before = was.find((f) => `${f.subject}|${f.attribute}|` === target && f.normValue === normalizeValue(old));
  if (!before) return null;
  const expected = keys(was.map((f) => (f === before ? { ...f, normValue: normalizeValue(newValue) } : f)));
  const plans = new Map<string, FixPlan>();
  for (const form of forms(old)) {
    for (let i = storage.indexOf(form); i >= 0; i = storage.indexOf(form, i + 1)) {
      // Code macros hold raw text; everywhere else the new value is escaped.
      const candidate = storage.slice(0, i) + (inCdata(storage, i) ? newValue : esc(newValue)) + storage.slice(i + form.length);
      const now = structured(candidate, title);
      if (keys(now).join('\n') !== expected.join('\n')) continue;
      // The value twice in one element (link text and its href): changing only the text would leave the old target.
      if (elementAround(storage, i).split(form).length > 2) return null;
      const after = now.find((f) => `${f.subject}|${f.attribute}|` === target && f.normValue === normalizeValue(newValue))!;
      plans.set(candidate, { before: before.excerpt, after: after.excerpt, storage: candidate });
    }
  }
  return plans.size === 1 ? [...plans.values()][0] : null;
}
