import { describe, expect, it } from 'vitest';
import { recallForPage } from './recall';

const REGISTRY = '<table><tr><th>Fact</th><th>Value</th><th>Owner</th><th>Effective from</th></tr>'
  + '<tr><td>Refund window</td><td>30 days</td><td>Finance</td><td></td></tr>'
  + '<tr><td>Refund window</td><td>14 days</td><td>Finance</td><td>2026-12-01</td></tr></table>';
const page = (storage: string) => async () => ({ storage, title: 'Fact Registry' });
const reply = (issueKey: string, created: string, body: string) => ({ issueKey, summary: `Order ${issueKey}`, url: `https://x/browse/${issueKey}`, created: new Date(created), body });

describe('recall', () => {
  it('lists replies that still state the old value, before and after the change, with a draft for the latter', async () => {
    let asked: unknown;
    const r = await recallForPage('R', {
      getPage: page(REGISTRY), now: new Date('2026-12-14'),
      customerReplies: async (words, value) => {
        asked = { words, value };
        return [
          reply('SUP-1', '2026-11-20', 'You can return it within 30 days.'),
          reply('SUP-2', '2026-12-05', 'Good news! You can request a refund within 30 days of delivery.'),
          reply('SUP-3', '2026-12-06', 'Refunds are processed within 30 days.'),
          reply('SUP-4', '2026-12-07', 'You can request a refund within 14 days.'),
        ];
      },
    });
    expect(asked).toEqual({ words: ['refund', 'return'], value: '30' });
    expect(r.hits.map((h) => [h.issueKey, h.when])).toEqual([['SUP-2', 'after-change'], ['SUP-1', 'promised-before']]);
    expect(r.hits[0]).toMatchObject({ excerpt: 'You can request a refund within 30 days of delivery.', oldValue: '30 days', newValue: '14 days' });
    expect(r.hits[0].draft).toContain('is 14 days (since 2026-12-01), not 30 days');
    expect(r.hits[1].draft).toBeNull();
  });

  it('a page that is not a registry, or Jira that cannot be searched, recalls nothing and says why', async () => {
    expect(await recallForPage('P', { getPage: page('<p>Hello</p>'), now: new Date(), customerReplies: async () => [] }))
      .toEqual({ rows: [], hits: [], jira: true });
    const r = await recallForPage('R', { getPage: page(REGISTRY), now: new Date('2026-12-14'), customerReplies: async () => null });
    expect(r).toMatchObject({ hits: [], jira: false });
    expect(r.rows).toHaveLength(1);
  });
});
