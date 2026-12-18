import { describe, expect, it } from 'vitest';
import type { ConflictRow } from '../data/db';
import type { StoredFact } from '../types';
import { bottlenecks, decisionQueue, documentedFacts, registryCandidates } from './decisions';
import { factMismatches } from './factcheck';
import { normalizeValue, registryRows, rowsInForce } from './facts';
import { parsePage } from './parse';

const fact = (pageId: string, attribute: string, value: string, subject = 'company'): StoredFact =>
  ({ pageId, subject, attribute, value, normValue: normalizeValue(value), excerpt: `${attribute}: ${value}` });
const PAGES = [
  { pageId: 'faq', title: 'Support FAQ', url: 'https://x/faq' },
  { pageId: 'pol', title: 'Refund policy', url: 'https://x/pol' },
  { pageId: 'hr', title: 'Leave policy', url: 'https://x/hr' },
  { pageId: 'reg', title: 'Fact registry', url: 'https://x/reg', registry: true },
];

describe('facts the pages document when the registry has no row', () => {
  it('an attribute every page states with the same value is documented, with its pages', () => {
    const d = documentedFacts([fact('faq', 'refund window', '14 days'), fact('pol', 'refund window', '14 days')], PAGES, []);
    expect(d).toEqual([expect.objectContaining({ fact: 'Refund window', attribute: 'refund window', subject: 'company', value: '14 days', applies: '',
      pages: [{ title: 'Support FAQ', url: 'https://x/faq' }, { title: 'Refund policy', url: 'https://x/pol' }] })]);
  });

  it('pages that disagree document nothing: that is a conflict to decide, not a fact', () => {
    expect(documentedFacts([fact('faq', 'refund window', '30 days'), fact('pol', 'refund window', '14 days')], PAGES, [])).toEqual([]);
  });

  it('the registry wins: an attribute it holds, and the registry page\'s own facts, are left out', () => {
    const reg = rowsInForce(registryRows(parsePage('<table><tr><th>Fact</th><th>Value</th></tr><tr><td>Refund window</td><td>14 days</td></tr></table>')), new Date());
    expect(documentedFacts([fact('faq', 'refund window', '30 days'), fact('reg', 'pto', '25 days')], PAGES, reg)).toEqual([]);
  });

  it('a technical fact (port, timeout) is no business fact', () => {
    expect(documentedFacts([fact('faq', 'port', '8080', 'payments-api')], PAGES, [])).toEqual([]);
  });

  it('a per-plan value applies to its plan', () => {
    expect(documentedFacts([fact('faq', 'response sla', '4 hours', 'premium')], PAGES, [])).toEqual([expect.objectContaining({ applies: 'premium' })]);
  });

  it('feeds the same work-item check as the registry', () => {
    const d = documentedFacts([fact('faq', 'refund window', '14 days'), fact('pol', 'refund window', '14 days')], PAGES, []);
    expect(factMismatches('Customer wants to return it within 30 days.', d)).toEqual([expect.objectContaining({ stated: '30 days', approved: '14 days' })]);
  });

  it('two or more agreeing pages make a registry candidate; one page does not', () => {
    const d = documentedFacts([fact('faq', 'refund window', '14 days'), fact('pol', 'refund window', '14 days'), fact('hr', 'pto', '25 days')], PAGES, []);
    expect(registryCandidates(d).map((c) => c.attribute)).toEqual(['refund window']);
  });
});

const NOW = new Date('2026-12-18T00:00:00Z');
const conflict = (id: number, attribute: string, edited: string, extra: Partial<ConflictRow> = {}): ConflictRow => ({
  id, pageA: `a${id}`, pageB: `b${id}`, titleA: 'Support FAQ', titleB: 'Refund policy', lastModifiedA: new Date('2026-11-01T00:00:00Z'),
  lastModifiedB: new Date(edited), subject: 'company', attribute, valueA: '30 days', valueB: '14 days', state: 'open',
  editorA: 'u-old', editorB: 'u-fin', ownerA: null, ownerB: null, ...extra,
});
const item = (key: string, text: string, blocks: string[] = []) => ({ key, text, blocks });

describe('the decision queue: what waits on whom', () => {
  it('a disputed fact lists the open work items that talk about it and what they block, the person to ask and its age', () => {
    const [q] = decisionQueue([conflict(1, 'refund window', '2026-12-08T00:00:00Z')],
      { 'refund window': [item('PAY-4', 'Customer wants a refund', ['PAY-9']), item('PAY-5', 'Update the logo')] }, NOW);
    expect(q).toMatchObject({ conflictId: 1, attribute: 'refund window', values: ['30 days', '14 days'], askAccountId: 'u-fin', days: 10,
      waiting: ['PAY-4'], downstream: ['PAY-9'], overdue: false });
  });

  it('more waiting work ranks first; age breaks a tie; past the drift window it is overdue', () => {
    const q = decisionQueue([conflict(1, 'pto', '2026-12-17T00:00:00Z'), conflict(2, 'refund window', '2026-11-20T00:00:00Z'),
      conflict(3, 'resolution sla', '2026-12-16T00:00:00Z')],
    { 'refund window': [item('PAY-4', 'refund asked')], pto: [], 'resolution sla': [item('SUP-1', 'resolve in 2 days'), item('SUP-2', 'resolution time')] }, NOW);
    expect(q.map((x) => x.conflictId)).toEqual([3, 2, 1]);
    expect(q.find((x) => x.conflictId === 2)!.overdue).toBe(true);
  });

  it('two pages that disagree with the registry on one fact are one item, with every conflict id', () => {
    const q = decisionQueue([conflict(1, 'refund window', '2026-12-08T00:00:00Z'), conflict(2, 'refund window', '2026-11-28T00:00:00Z', { pageA: 'macros' })],
      { 'refund window': [item('PAY-4', 'Customer wants a refund')] }, NOW);
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ conflictIds: [1, 2], days: 20, waiting: ['PAY-4'] });
  });

  it('a work item has to talk about refunds, not just "return" something', () => {
    const [q] = decisionQueue([conflict(1, 'refund window', '2026-12-08T00:00:00Z')],
      { 'refund window': [item('MOB-6', 'Express checkout should return the user to the cart'), item('PAY-7', 'Customer wants to return it')] }, NOW);
    expect(q.waiting).toEqual(['PAY-7']);
  });

  it('a decided conflict is not waiting', () => {
    expect(decisionQueue([conflict(1, 'pto', '2026-12-17T00:00:00Z', { state: 'confirmed' })], {}, NOW)).toEqual([]);
  });

  it('bottlenecks: who holds the most decisions and how much work waits on them', () => {
    const q = decisionQueue([conflict(1, 'refund window', '2026-12-08T00:00:00Z'), conflict(2, 'pto', '2026-12-08T00:00:00Z', { editorB: 'u-hr' }),
      conflict(3, 'resolution sla', '2026-12-08T00:00:00Z')],
    { 'refund window': [item('PAY-4', 'refund')], 'resolution sla': [item('SUP-1', 'resolve it'), item('PAY-4', 'refund, resolve')] }, NOW);
    expect(bottlenecks(q)).toEqual([{ accountId: 'u-fin', decisions: 2, waiting: 2 }, { accountId: 'u-hr', decisions: 1, waiting: 0 }]);
  });
});
