import { REGISTRY_COLUMNS, normKey, normalizeValue, type RegistryRow } from './facts';
import { STRICT, named, statedIn, unit } from './factcheck';
import { PROCESSING, SPOKEN } from './recall';
import { parsePage } from './parse';

/** A row meeting notes propose for the registry: the new value of a fact the registry already has. */
export type Proposal = { fact: string; applies: string; owner: string; current: string; value: string; from: string; why: string };

/** Notes say what was decided, often as a change ("moves from 14 to 21 days"); only plain history is skipped. */
const PAST = /\b(used to|previously|formerly|for instance|for example)\b/i;
const ISO = /\b(\d{4}-\d{2}-\d{2})\b/;

/**
 * For each registry fact in force, the first sentence of meeting notes that gives it a new value of the same unit:
 * the last such value in the sentence ("from 14 to 21 days" proposes 21 days). Same words as the work item check;
 * a per-plan fact counts only when its plan is named. A person confirms each proposal before it is written.
 */
export function proposedRows(text: string, rows: RegistryRow[]): Proposal[] {
  const sentences = text.replace(/\be\.g\.,?/gi, 'for example').split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s && !PAST.test(s));
  return rows.flatMap((r) => {
    const words = STRICT[r.attribute] ?? SPOKEN[r.attribute];
    if (!words) return [];
    const perPlan = rows.some((o) => o !== r && o.attribute === r.attribute && o.subject === r.subject && o.applies !== r.applies);
    for (const s of sentences) {
      if (!words.test(s) || (r.attribute === 'refund window' && PROCESSING.test(s))) continue;
      if ((r.applies || perPlan) && !(r.applies && named(s, r.applies))) continue;
      const values = statedIn(s).filter((v) => unit(v) === unit(r.value));
      const value = values.at(-1)?.trim();
      if (!value || normalizeValue(value) === normalizeValue(r.value)) continue;
      return [{ fact: r.fact, applies: r.applies, owner: r.owner, current: r.value, value, from: s.match(ISO)?.[1] ?? '', why: s.slice(0, 300) }];
    }
    return [];
  });
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
type NewRow = { fact: string; value: string; applies: string; owner: string; from: string; why: string };

/** The registry page's storage with one more row at the end of its registry table, in that table's column order. */
export function appendRegistryRow(storage: string, row: NewRow): string | null {
  for (const m of storage.matchAll(/<table\b[\s\S]*?<\/table>/gi)) {
    const header = parsePage(m[0]).tables[0]?.header;
    if (!header) continue;
    const kinds = header.map((h) => (Object.entries(REGISTRY_COLUMNS).find(([, names]) => names.includes(normKey(h)))?.[0] ?? '') as keyof NewRow | '');
    if (!kinds.includes('fact') || !kinds.includes('value')) continue;
    const tr = `<tr>${kinds.map((k) => `<td>${k ? esc(row[k]) : ''}</td>`).join('')}</tr>`;
    const table = m[0];
    const at = table.lastIndexOf('</tbody>') >= 0 ? table.lastIndexOf('</tbody>') : table.lastIndexOf('</table>');
    return storage.slice(0, m.index!) + table.slice(0, at) + tr + table.slice(at) + storage.slice(m.index! + table.length);
  }
  return null;
}
