import { describe, expect, it } from 'vitest';
import type { ConflictRow } from '../data/db';
import { normalizeValue } from '../engine/facts';
import { candidatesFor, decisionsForSpace, type DecisionDeps } from './decisions';

const row = (id: number, extra: Partial<ConflictRow> = {}): ConflictRow => ({
  id, pageA: 'faq', pageB: 'pol', titleA: 'Support FAQ', titleB: 'Refund policy', lastModifiedA: new Date('2026-11-01T00:00:00Z'),
  lastModifiedB: new Date('2026-12-08T00:00:00Z'), subject: 'company', attribute: 'refund window', valueA: '30 days', valueB: '14 days',
  state: 'open', editorA: 'u-old', editorB: 'u-fin', ownerA: null, ownerB: null, ...extra,
});
const deps = (over: Partial<DecisionDeps> = {}): DecisionDeps => ({
  conflicts: async () => [row(1)],
  visiblePageIds: async (ids) => new Set(ids),
  openItemsAbout: async () => [{ key: 'PAY-4', text: 'Customer wants a refund', blocks: ['PAY-9'] }],
  names: async () => ({ 'u-fin': 'Fran Finance' }),
  now: new Date('2026-12-18T00:00:00Z'),
  driftDays: 14,
  ...over,
});

describe('decisions for a space', () => {
  it('the queue names the person to ask, the waiting work and the bottleneck', async () => {
    const d = await decisionsForSpace('PAY', deps());
    expect(d.queue).toEqual([expect.objectContaining({ conflictId: 1, label: 'Refund window', sides: [{ value: '30 days', pages: ['Support FAQ'] }, { value: '14 days', pages: ['Refund policy'] }], hidden: false,
      ask: { accountId: 'u-fin', name: 'Fran Finance' }, days: 10, waiting: ['PAY-4'], downstream: ['PAY-9'] })]);
    expect(d.bottlenecks).toEqual([{ accountId: 'u-fin', name: 'Fran Finance', decisions: 1, waiting: 1 }]);
  });

  it('a page the caller cannot open lends no title, value or person', async () => {
    const d = await decisionsForSpace('PAY', deps({ visiblePageIds: async () => new Set(['faq']) }));
    expect(d.queue[0]).toMatchObject({ sides: [{ value: '30 days', pages: ['Support FAQ'] }], hidden: true });
    expect(d.queue[0].ask).toBeUndefined();
    expect(d.bottlenecks).toEqual([]);
  });

  it('two stale pages against one registry value are one line: the value and every page that says it', async () => {
    const d = await decisionsForSpace('PAY', deps({ conflicts: async () => [row(1), row(2, { pageA: 'mac', titleA: 'Support Macros' })] }));
    expect(d.queue).toHaveLength(1);
    expect(d.queue[0].sides).toEqual([{ value: '30 days', pages: ['Support FAQ', 'Support Macros'] }, { value: '14 days', pages: ['Refund policy'] }]);
  });

  it('Jira that cannot be searched leaves the waiting work empty, not the queue', async () => {
    const d = await decisionsForSpace('PAY', deps({ openItemsAbout: async () => null }));
    expect(d.queue[0]).toMatchObject({ waiting: [], downstream: [] });
  });
});

describe('registry candidates', () => {
  const f = (pageId: string, value: string) => ({ pageId, subject: 'company', attribute: 'pto', value, normValue: normalizeValue(value), excerpt: '' });
  const REG = '<table><tr><th>Fact</th><th>Value</th></tr><tr><td>Refund window</td><td>14 days</td></tr></table>';
  it('facts two visible pages agree on, not in the registry, with the registry page to add them to', async () => {
    const c = await candidatesFor({
      registryPages: async () => [{ pageId: 'reg', title: 'Registry', url: 'u' }],
      getPage: async () => ({ storage: REG }),
      businessFacts: async () => [f('hr', '25 days'), f('wiki', '25 days'), f('hidden', '25 days')],
      visiblePages: async (ids) => new Map(ids.filter((i) => i !== 'hidden').map((i) => [i, { title: i.toUpperCase(), url: `https://x/${i}` }])),
    });
    expect(c).toEqual({ registryPageId: 'reg', items: [{ fact: 'PTO', value: '25 days', applies: '', pages: [{ title: 'HR', url: 'https://x/hr' }, { title: 'WIKI', url: 'https://x/wiki' }] }] });
  });
});
