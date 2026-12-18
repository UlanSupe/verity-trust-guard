import { describe, expect, it } from 'vitest';
import { registryRows, rowsInForce } from './facts';
import { appendRegistryRow, proposedRows } from './capture';
import { parsePage } from './parse';

const REGISTRY = '<p>Approved values.</p><table><tbody><tr><th>Fact</th><th>Value</th><th>Applies to</th><th>Owner</th><th>Effective from</th><th>Why</th></tr>'
  + '<tr><td>Refund window</td><td>14 days</td><td></td><td>Finance</td><td>2026-12-01</td><td></td></tr>'
  + '<tr><td>Max discount</td><td>15%</td><td></td><td>Sales Ops</td><td></td><td></td></tr>'
  + '<tr><td>Response SLA</td><td>4 hours</td><td>Premium</td><td>Support</td><td></td><td></td></tr>'
  + '<tr><td>Response SLA</td><td>24 hours</td><td>Standard</td><td>Support</td><td></td><td></td></tr></tbody></table>';
const ROWS = rowsInForce(registryRows(parsePage(REGISTRY)), new Date('2026-12-14T00:00:00Z'));
const propose = (text: string) => proposedRows(text, ROWS);

describe('meeting notes that change a registry fact', () => {
  it('proposes a new row with the new value, owner, date and the sentence as the reason', () => {
    expect(propose('Attendees: Finance, Support.\nWe agreed the refund window moves from 14 to 21 days from 2027-01-01.')).toEqual([{
      fact: 'Refund window', applies: '', owner: 'Finance', current: '14 days', value: '21 days', from: '2027-01-01',
      why: 'We agreed the refund window moves from 14 to 21 days from 2027-01-01.',
    }]);
  });
  it('reads limits and per-plan facts too, and leaves the date empty when the notes give none', () => {
    expect(propose('Decision: max discount goes to 18% for Q2.')).toMatchObject([{ fact: 'Max discount', value: '18%', from: '' }]);
    expect(propose('Premium customers will get a response within 2 hours.')).toMatchObject([{ fact: 'Response SLA', applies: 'Premium', value: '2 hours' }]);
  });
  it('says nothing when the notes repeat the approved value or talk about other things', () => {
    for (const s of ['Reminder: the refund window is 14 days.', 'The customer waited 30 days before asking for a refund.',
      'Ship the release in 3 weeks.', 'Refunds are processed within 5 days.',
      'For instance 100 x 19.6% = 119.60 (incl 19.60 VAT) -10% discount (11.96) = 107.64.', 'E.g. a 30% discount would cost too much.'])
      expect(propose(s)).toEqual([]);
  });
});

describe('appendRegistryRow', () => {
  it('adds a row in the registry table\'s own column order, escaped', () => {
    const out = appendRegistryRow(REGISTRY, { fact: 'Refund window', value: '21 days', applies: '', owner: 'Finance', from: '2027-01-01', why: 'Notes <Q1> & review' });
    expect(out).toContain('<tr><td>Refund window</td><td>21 days</td><td></td><td>Finance</td><td>2027-01-01</td><td>Notes &lt;Q1&gt; &amp; review</td></tr></tbody></table>');
    expect(rowsInForce(registryRows(parsePage(out!)), new Date('2027-02-01')).find((r) => r.attribute === 'refund window')?.value).toBe('21 days');
  });
  it('leaves the reason out when the table has no Why column, and gives null for a page with no registry', () => {
    const noWhy = REGISTRY.replace('<th>Why</th>', '').replace(/<td><\/td><\/tr>/g, '</tr>');
    expect(appendRegistryRow(noWhy, { fact: 'PTO', value: '25 days', applies: '', owner: 'HR', from: '', why: 'x' }))
      .toContain('<tr><td>PTO</td><td>25 days</td><td></td><td>HR</td><td></td></tr></tbody></table>');
    expect(appendRegistryRow('<p>No table</p>', { fact: 'PTO', value: '25 days', applies: '', owner: 'HR', from: '', why: '' })).toBeNull();
  });
});
