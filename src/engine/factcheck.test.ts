import { describe, expect, it } from 'vitest';
import { registryRows, rowsInForce } from './facts';
import { factMismatches } from './factcheck';
import { parsePage } from './parse';

const REGISTRY = '<table><tr><th>Fact</th><th>Value</th><th>Applies to</th><th>Owner</th><th>Effective from</th></tr>'
  + '<tr><td>Refund window</td><td>30 days</td><td></td><td>Finance</td><td></td></tr>'
  + '<tr><td>Refund window</td><td>14 days</td><td></td><td>Finance</td><td>2026-12-01</td></tr>'
  + '<tr><td>Max discount</td><td>15%</td><td></td><td>Sales Ops</td><td></td></tr>'
  + '<tr><td>Response SLA</td><td>4 hours</td><td>Premium</td><td>Support</td><td></td></tr>'
  + '<tr><td>Response SLA</td><td>24 hours</td><td>Standard</td><td>Support</td><td></td></tr>'
  + '<tr><td>PTO</td><td>25 days</td><td></td><td>HR</td><td></td></tr></table>';
const ROWS = rowsInForce(registryRows(parsePage(REGISTRY)), new Date('2026-12-14T00:00:00Z'));
const check = (text: string) => factMismatches(text, ROWS);

describe('a work item that states a registry fact with another value', () => {
  it('names the stated value, the approved one, its owner and date, and the sentence', () => {
    expect(check('Customer asks for a refund. Our FAQ says you can return it within 30 days, so approve it.')).toEqual([{
      fact: 'Refund window', attribute: 'refund window', applies: '', approved: '14 days', stated: '30 days', owner: 'Finance',
      from: '2026-12-01', excerpt: 'Our FAQ says you can return it within 30 days, so approve it.',
    }]);
  });

  it('elapsed time is not the window: "after 20 days", "3 days ago", "it has been 40 days"', () => {
    expect(check('Customer asks for a refund after 20 days. Our FAQ says you can return it within 30 days, so please approve it.'))
      .toMatchObject([{ stated: '30 days', excerpt: 'Our FAQ says you can return it within 30 days, so please approve it.' }]);
    for (const s of ['Customer asks for a refund after 20 days.', 'She asked for a refund 3 days ago.', 'It has been 40 days since the refund request.',
      'The refund request came in 20 days late.'])
      expect(check(s)).toEqual([]);
  });

  it('reads the plan a per-plan fact applies to, and stays quiet when no plan is named', () => {
    expect(check('Premium customers get a response within 8 hours.')).toMatchObject([{ fact: 'Response SLA', applies: 'Premium', approved: '4 hours', stated: '8 hours' }]);
    expect(check('Standard customers get a response within 24 hours.')).toEqual([]);
    expect(check('We respond within 8 hours.')).toEqual([]);
  });

  it('finds HR facts too', () => {
    expect(check('New hires get 20 days of PTO per year.')).toMatchObject([{ fact: 'PTO', approved: '25 days', stated: '20 days', owner: 'HR' }]);
  });

  it('is quiet for the approved value in another spelling, other units, processing time, history and limits', () => {
    for (const s of ['You can return it within 14 days.', 'You can return it within fourteen days.',
      'The customer waited 3 weeks before asking for a refund.', 'Refunds are processed within 30 days.',
      'The refund window used to be 30 days.', 'We can offer a 10% discount.', 'Offer a 25% discount.',
      'Pro at $39/month.', 'Ship it in 30 days.'])
      expect(check(s)).toEqual([]);
  });

  it('is quiet on technical and meeting text found in 5,933 Apache pages', () => {
    for (const s of ['He will draft a plan after he is back from vacation in the next 2 weeks.',
      'The precision table stores raw precision data for 1 day, when user queries for past 1 hour of data, the AMS API returns raw precision data.',
      'Updates to the protocol to return the logStartOffset per partition (with KIP) - 2 days.',
      'i am back from a three week vacation - sorry for not communicating that properly',
      'If the return is not received within 30 days then all these replacement orders are canceled by a scheduled batch process.'])
      expect(check(s)).toEqual([]);
  });
});
