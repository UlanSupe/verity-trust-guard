import { describe, expect, it } from 'vitest';
import deals from './fixtures/deals50.json';
import { dealBreach } from './guard';
import { registryRows, rowsInForce } from './facts';
import { parsePage } from './parse';

// 50 deal notes written and labelled by a separate agent that never saw this code (Pro $49/month, Business $99/month, cap 15%).
const REGISTRY = `<table><tbody><tr><th>Fact</th><th>Value</th><th>Applies to</th><th>Owner</th><th>Effective from</th></tr>
<tr><td>Max discount</td><td>15%</td><td></td><td>Sales Ops</td><td></td></tr>
<tr><td>Price</td><td>$49/month</td><td>Pro</td><td>Finance</td><td></td></tr>
<tr><td>Price</td><td>$99/month</td><td>Business</td><td>Finance</td><td></td></tr></tbody></table>`;
const rows = rowsInForce(registryRows(parsePage(REGISTRY)), new Date('2026-12-15'));

describe('deal guard on 50 independently written deals', () => {
  it('has at most one false alarm', () => {
    const got = (deals as { text: string; breach: boolean; why: string }[]).map((d) => ({ ...d, flagged: !!dealBreach(d.text, rows) }));
    const fp = got.filter((d) => d.flagged && !d.breach);
    const tp = got.filter((d) => d.flagged && d.breach).length;
    const missed = got.filter((d) => !d.flagged && d.breach);
    console.log(`deals50: ${tp}/${tp + missed.length} breaches caught, ${fp.length} false alarms`);
    for (const d of [...fp, ...missed]) console.log(`${d.flagged ? 'FALSE ALARM' : 'MISSED'}: ${d.text} [${d.why}]`);
    expect(fp.length).toBeLessThanOrEqual(1);
  });
});
