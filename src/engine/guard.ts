import { COMPANY, normalizeValue, type RegistryRow } from './facts';

/** Registry facts that are upper limits on a deal, and the words a deal uses for them. */
const CAPS: Record<string, RegExp> = { 'discount cap': /\bdiscounts?\b|%\s*off\b/i };
/** Sentences about an earlier deal ("last year they had 25% off"). Narrower than the page HISTORY: "before quarter end" is a deadline. */
const PAST = /\b(was|were|used to|previously|formerly|last (?:year|quarter|month|time)|in the past|no longer)\b/i;
const PERCENT = /(\d+(?:\.\d+)?)\s?%/g;

export type Breach = { attribute: string; fact: string; owner: string; from: string; cap: string; stated: string; excerpt: string; /** How a price or free months became a discount. */ how?: string; /** The registry's reason for the cap. */ why?: string };

const percent = (v: string) => {
  const m = /^(\d+(?:\.\d+)?)%$/.exec(normalizeValue(v));
  return m ? Number(m[1]) : null;
};

/** For each company-wide cap in force: the highest value the deal text states, when it is above the registry's limit. */
export function capBreaches(text: string, rows: RegistryRow[]): Breach[] {
  const sentences = text.split(/(?<=[.!?;])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  return rows.flatMap((r) => {
    const words = CAPS[r.attribute];
    const cap = words && r.subject === COMPANY ? percent(r.value) : null;
    if (cap == null) return [];
    let best: { v: number; s: string } | null = null;
    for (const s of sentences) {
      if (!words.test(s) || PAST.test(s)) continue;
      for (const m of s.matchAll(PERCENT)) if (!best || Number(m[1]) > best.v) best = { v: Number(m[1]), s };
    }
    return best && best.v > cap ? [{ attribute: r.attribute, fact: r.fact, owner: r.owner, from: r.from, why: r.why, cap: r.value, stated: `${best.v}%`, excerpt: best.s.slice(0, 200) }] : [];
  });
}

/** The comment Verity leaves on the deal: the limit, its owner and date, the source version, and who to ask. */
export const guardComment = (b: Breach, source: { title: string; url: string; version: number | null }) =>
  `Verity deal guard: this deal offers a ${b.stated} discount${b.how ? ` (${b.how})` : ''}, above the approved ${b.fact.toLowerCase()} of ${b.cap}`
  + `${b.owner || b.from ? ` (${[b.owner && `owner ${b.owner}`, b.from && `since ${b.from}`].filter(Boolean).join(', ')})` : ''}. `
  + `${b.why ? `Why: ${b.why.replace(/\.$/, '')}. ` : ''}`
  + `Source: ${source.title}${source.version != null ? `, version ${source.version}` : ''}, ${source.url}. `
  + `Ask ${b.owner || 'the fact owner'} for an exception before approving.`;

const sentencesOf = (text: string) => text.split(/(?<=[.!?;])\s+|\n+/).map((s) => s.trim()).filter((s) => s && !PAST.test(s));
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const amount = (n: string) => Number(n.replace(/,/g, ''));
const pct = (x: number) => `${Math.round(x * 10) / 10}%`;
const PERIOD = (p: string) => (/^(mo|month)/i.test(p) ? 'month' : 'year');
/** A registry price with its billing period ("$49/month", "$99 per month"); no period, no price: Verity never guesses one. */
const LIST = /^([$€£])\s?(\d[\d,]*(?:\.\d+)?)\s*(?:\/|per)\s*(?:(?:user|seat)\s*(?:\/|per)\s*)?(mo|month|yr|year)\b/i;
const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const FREE = /\b(\d+|one|two|three|four|five|six)\s+(?:free\s+months?|months?\s+(?:free|at no (?:cost|charge)))\b/i;
const TERM = /\b(annual|yearly)\b|\b(\d+)[- ]month\b|\b(\d+)\s+months?\s+(?:term|contract|commitment)\b|\b(\d+|one|two|three)[- ]year\b/i;

/**
 * A deal that never says "discount" can still give one: a quoted price below the registry's list price for the same plan
 * and billing period, or free months on a stated term. Each becomes an effective percent checked against the discount cap.
 */
export function priceBreaches(text: string, rows: RegistryRow[]): Breach[] {
  const capRow = rows.find((r) => r.attribute === 'discount cap' && r.subject === COMPANY && percent(r.value) != null);
  if (!capRow) return [];
  const cap = percent(capRow.value)!;
  const lists = rows.flatMap((r) => {
    const m = r.attribute === 'price' && r.applies ? LIST.exec(r.value.trim()) : null;
    return m ? [{ plan: r.applies, cur: m[1], list: amount(m[2]), period: PERIOD(m[3]), value: r.value.trim() }] : [];
  });
  const found: { v: number; s: string; how: string }[] = [];
  for (const s of sentencesOf(text)) {
    for (const l of lists) {
      const re = new RegExp(`\\b${esc(l.plan)}\\b(?:\\s+(?!competitors?\\b|rivals?\\b|charges?\\b|vs\\b|versus\\b|seats?\\b|add-?ons?\\b|extras?\\b|licen[cs]es?\\b)[\\w-]+){0,6}?\\s+(?:at|for)\\s+(${esc(l.cur)})\\s?(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:\\/|per|a)\\s*(?:(?:user|seat)\\s*(?:\\/|per)\\s*)?(mo|month|yr|year)\\b`, 'i');
      const m = re.exec(s);
      if (m && PERIOD(m[3]) === l.period && amount(m[2]) < l.list) {
        found.push({ v: (1 - amount(m[2]) / l.list) * 100, s, how: `${l.cur}${m[2]} vs list ${l.value}` });
      }
    }
    const f = FREE.exec(s);
    const t = f ? TERM.exec(s.replace(f[0], '')) : null;
    if (f && t) {
      const n = NUM[f[1].toLowerCase()] ?? Number(f[1]);
      const months = t[1] ? 12 : t[2] ? Number(t[2]) : t[3] ? Number(t[3]) : 12 * (NUM[t[4].toLowerCase()] ?? Number(t[4]));
      if (months > 0) found.push({ v: (n / months) * 100, s, how: `${n} free month${n === 1 ? '' : 's'} on a ${months}-month term` });
    }
  }
  const best = found.sort((a, b) => b.v - a.v)[0];
  return best && best.v > cap ? [{ attribute: capRow.attribute, fact: capRow.fact, owner: capRow.owner, from: capRow.from, why: capRow.why, cap: capRow.value,
    stated: pct(best.v), excerpt: best.s.slice(0, 200), how: best.how }] : [];
}

/** The worst breach a deal makes: a stated discount, a price below list or free months, whichever gives the most. */
export const dealBreach = (text: string, rows: RegistryRow[]): Breach | undefined =>
  [...capBreaches(text, rows), ...priceBreaches(text, rows)].sort((a, b) => parseFloat(b.stated) - parseFloat(a.stated))[0];
