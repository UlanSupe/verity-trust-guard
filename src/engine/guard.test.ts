import { describe, expect, it } from 'vitest';
import { capBreaches, guardComment, priceBreaches } from './guard';
import { registryRows, rowsInForce } from './facts';
import { parsePage } from './parse';

const REGISTRY = `<table><tbody>
<tr><th>Fact</th><th>Value</th><th>Applies to</th><th>Owner</th><th>Effective from</th></tr>
<tr><td>Max discount</td><td>20%</td><td></td><td>Sales Ops</td><td></td></tr>
<tr><td>Max discount</td><td>15%</td><td></td><td>Sales Ops</td><td>2026-12-13</td></tr>
<tr><td>Refund window</td><td>14 days</td><td></td><td>Finance</td><td></td></tr>
<tr><td>Price</td><td>$49/month</td><td>Pro</td><td>Finance</td><td></td></tr>
<tr><td>Price</td><td>$99 per month</td><td>Business</td><td>Finance</td><td></td></tr>
<tr><td>Price</td><td>$20</td><td>Lite</td><td>Finance</td><td></td></tr>
</tbody></table>`;
const rows = rowsInForce(registryRows(parsePage(REGISTRY)), new Date('2026-12-14'));

describe('deal guard', () => {
  it('flags a deal that offers more than the discount cap in force', () => {
    const [b] = capBreaches('Acme renewal.\nWe agreed on a 25% discount for two years.', rows);
    expect(b).toMatchObject({ fact: 'Max discount', cap: '15%', stated: '25%', owner: 'Sales Ops', from: '2026-12-13' });
    expect(b.excerpt).toBe('We agreed on a 25% discount for two years.');
  });

  it('lets a deal at or under the cap pass', () => {
    expect(capBreaches('Renewal with a 15% discount.', rows)).toEqual([]);
    expect(capBreaches('Renewal with a 10% discount.', rows)).toEqual([]);
  });

  it('ignores percentages that are not about the discount, and history', () => {
    expect(capBreaches('Usage grew 40% this year. Discount: 10%.', rows)).toEqual([]);
    expect(capBreaches('Last year they previously had a 30% discount. Now 10% discount.', rows)).toEqual([]);
  });

  it('uses the highest discount the deal states', () => {
    expect(capBreaches('Year one: 12% discount. Year two: 18% discount.', rows)[0].stated).toBe('18%');
  });

  it('says the limit, its owner, the source version and who to ask', () => {
    const [b] = capBreaches('A 25% discount.', rows);
    expect(guardComment(b, { title: 'Company Fact Registry', url: 'https://x/wiki/p/1', version: 3 })).toBe(
      'Verity deal guard: this deal offers a 25% discount, above the approved max discount of 15% (owner Sales Ops, since 2026-12-13). '
      + 'Source: Company Fact Registry, version 3, https://x/wiki/p/1. Ask Sales Ops for an exception before approving.');
  });

  it('turns a quoted price below list into a discount and shows the arithmetic', () => {
    const [b] = priceBreaches('Acme renewal. We can do Pro at $39/month if they sign this week.', rows);
    expect(b).toMatchObject({ fact: 'Max discount', cap: '15%', stated: '20.4%', how: '$39 vs list $49/month', owner: 'Sales Ops' });
    expect(guardComment(b, { title: 'R', url: 'u', version: 7 })).toContain('offers a 20.4% discount ($39 vs list $49/month), above the approved max discount of 15%');
    expect(priceBreaches('Business for $80 per user per month.', rows)[0].stated).toBe('19.2%');
  });

  it('lets a quoted price within the cap, at list, or for another product pass', () => {
    for (const t of ['Pro at $42/month.', 'Pro at $49/month.', 'Competitor X charges $30/month.', 'Add-on seats at $10/month.', 'Extra Business seats at $12/seat/month for 10 users.', 'Pro add-on at $5/month.',
      'Last year Pro was at $35/month; now list.', 'Pro at €39/month.'])
      expect(priceBreaches(t, rows), t).toEqual([]);
  });

  it('never guesses a price the registry does not approve for that period', () => {
    expect(priceBreaches('Pro at $400/year, paid up front.', rows)).toEqual([]);
    expect(priceBreaches('Lite at $10.', rows)).toEqual([]);
  });

  it('counts free months against the stated term', () => {
    const [b] = priceBreaches('Renewal: 2 months free on an annual plan.', rows);
    expect(b).toMatchObject({ stated: '16.7%', how: '2 free months on a 12-month term' });
    expect(priceBreaches('One month free on a 12-month contract.', rows)).toEqual([]);
    expect(priceBreaches('6 months free on a 24-month contract.', rows)[0].stated).toBe('25%');
    expect(priceBreaches('Three months free.', rows)).toEqual([]);
  });

  it('reads a few words between the plan and its price, "N% off", and deadlines that are not history', () => {
    expect(priceBreaches('Pro for a two-person consultancy at $30/month.', rows)[0].stated).toBe('38.8%');
    expect(priceBreaches('Business plan for the logistics account quoted at $80/month.', rows)[0].stated).toBe('19.2%');
    expect(priceBreaches('Pro for 10 users at $39/month.', rows)[0].stated).toBe('20.4%');
    expect(capBreaches('We are offering 16% off because they are a referral partner.', rows)[0].stated).toBe('16%');
    expect(priceBreaches('2 months free on an annual Pro plan to close before quarter end.', rows)[0].stated).toBe('16.7%');
    expect(capBreaches('Usage grew 40% and VAT is 20%; discount 10%.', rows)).toEqual([]);
    expect(capBreaches('Last year they had 25% off; this year 10% off.', rows)).toEqual([]);
  });
});

describe('the reason in the deal guard comment', () => {
  it('says why the cap exists when the registry gives a reason', () => {
    const b = { attribute: 'discount cap', fact: 'Max discount', owner: 'Sales Ops', from: '2026-12-13', cap: '15%', stated: '25%', excerpt: 'x', why: 'Q1 margin target' };
    expect(guardComment(b, { title: 'R', url: 'u', version: 2 })).toContain('(owner Sales Ops, since 2026-12-13). Why: Q1 margin target. Source: R, version 2, u.');
  });
});
