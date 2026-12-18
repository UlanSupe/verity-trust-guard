import { describe, expect, it } from 'vitest';
import { parsePage } from './parse';
import { classify, correctionDraft, mentions, supersededRows } from './recall';

const REGISTRY = '<table><tr><th>Fact</th><th>Value</th><th>Owner</th><th>Effective from</th></tr>'
  + '<tr><td>Refund window</td><td>30 days</td><td>Finance</td><td></td></tr>'
  + '<tr><td>Refund window</td><td>14 days</td><td>Finance</td><td>2026-12-01</td></tr>'
  + '<tr><td>Max discount</td><td>15%</td><td>Sales Ops</td><td></td></tr></table>';
const NOW = new Date('2026-12-14T00:00:00Z');

describe('superseded registry rows', () => {
  it('an older row of a fact is the old value; the row in force is the new one', () => {
    expect(supersededRows(parsePage(REGISTRY), NOW)).toEqual([
      { fact: 'Refund window', attribute: 'refund window', applies: '', oldValue: '30 days', newValue: '14 days', since: '2026-12-01', owner: 'Finance' },
    ]);
  });
  it('before the new row takes effect nothing is superseded yet', () => {
    expect(supersededRows(parsePage(REGISTRY), new Date('2026-11-20'))).toEqual([]);
  });
});

describe('mentions of an old value', () => {
  const said = (s: string) => mentions(s, 'refund window', '30 days');
  it('finds the old value said to a customer, in any spelling', () => {
    expect(said('Hi Ana! You can return it within 30 days of delivery. Thanks')).toEqual(['You can return it within 30 days of delivery.']);
    expect(said('Our money-back guarantee lasts thirty days.')).toHaveLength(1);
    expect(said('Refund window: 30-day')).toHaveLength(1);
  });
  it('finds an old percentage in a sales reply', () => {
    expect(mentions('Good news for the renewal: we can offer up to 20% discount if you sign this month.', 'discount cap', '20%')).toHaveLength(1);
  });
  it('ignores the traps: processing time, trials, payment terms, notice, history, the new value', () => {
    for (const s of ['Refunds are processed within 30 days.', 'Your 30-day trial starts today.', 'Payment is Net 30.',
      "We need 30 days' notice to cancel.", 'The old 30-day refund window no longer applies.', 'You can request a refund within 14 days.'])
      expect(said(s)).toEqual([]);
  });
});

describe('before or after the change', () => {
  it('a reply sent before the change was a promise; after it, an error', () => {
    expect(classify(new Date('2026-11-28'), '2026-12-01')).toBe('promised-before');
    expect(classify(new Date('2026-12-03'), '2026-12-01')).toBe('after-change');
    expect(classify(new Date('2026-12-03'), null)).toBe('unknown');
  });
  it('drafts a correction a person can send, only for replies after the change', () => {
    const row = { fact: 'Refund window', attribute: 'refund window', applies: '', oldValue: '30 days', newValue: '14 days', since: '2026-12-01', owner: 'Finance' };
    expect(correctionDraft(row, 'after-change')).toBe('A correction to our earlier reply: the refund window is 14 days (since 2026-12-01), not 30 days. Sorry for the confusion.');
    expect(correctionDraft(row, 'promised-before')).toBeNull();
  });
});
