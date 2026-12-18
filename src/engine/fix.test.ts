import { describe, expect, it } from 'vitest';
import { extractFacts } from './facts';
import { planFix } from './fix';
import { parsePage } from './parse';

const TITLE = 'Payments Runbook';
const factOf = (storage: string, value: string, subject?: string) => {
  const f = extractFacts(parsePage(storage), TITLE).find((x) => x.value === value && (!subject || x.subject === subject));
  if (!f) throw new Error(`no fact ${value} in fixture`);
  return { subject: f.subject, attribute: f.attribute, value: f.value };
};
const entity = (rows: [string, string][]) =>
  `<table><tr><th>Service</th><th>Port</th></tr>${rows.map(([s, p]) => `<tr><td>${s}</td><td>${p}</td></tr>`).join('')}</table>`;
const code = (body: string) => `<ac:structured-macro ac:name="code"><ac:plain-text-body><![CDATA[${body}]]></ac:plain-text-body></ac:structured-macro>`;

describe('planFix', () => {
  it('entity table', () => {
    const s = entity([['payments-api', '8080']]);
    const plan = planFix(s, TITLE, factOf(s, '8080'), '9090')!;
    expect(plan.after).toContain('9090');
    expect(plan.before).toContain('8080');
    expect(plan.storage).toContain('<td>9090</td>');
    expect(plan.storage).not.toContain('8080');
  });

  it('two-column table', () => {
    const s = '<table><tr><td>Port</td><td>8080</td></tr></table>';
    expect(planFix(s, TITLE, factOf(s, '8080'), '9090')?.storage).toBe('<table><tr><td>Port</td><td>9090</td></tr></table>');
  });

  it('label line', () => {
    const s = '<p>Port: 8080</p>';
    expect(planFix(s, TITLE, factOf(s, '8080'), '9090')?.storage).toBe('<p>Port: 9090</p>');
  });

  it('env var in code macro', () => {
    const s = code('PORT=8080\nHOST=pay.internal');
    expect(planFix(s, TITLE, factOf(s, '8080'), '9090')?.storage).toBe(code('PORT=9090\nHOST=pay.internal'));
  });

  it('value repeated in another row', () => {
    const s = entity([['payments-api', '8080'], ['ledger', '8080']]);
    const plan = planFix(s, TITLE, factOf(s, '8080', 'ledger'), '9090')!;
    expect(plan.storage).toBe(entity([['payments-api', '8080'], ['ledger', '9090']]));
  });

  it('value inside a macro attribute', () => {
    const s = '<ac:structured-macro ac:name="info" ac:macro-id="8080"></ac:structured-macro><p>Port: 8080</p>';
    expect(planFix(s, TITLE, factOf(s, '8080'), '9090')?.storage)
      .toBe('<ac:structured-macro ac:name="info" ac:macro-id="8080"></ac:structured-macro><p>Port: 9090</p>');
  });

  it('ambiguous: the same fact stated twice', () => {
    const s = '<table><tr><td>Port</td><td>8080</td></tr></table><p>Port: 8080</p>';
    expect(planFix(s, TITLE, factOf(s, '8080'), '9090')).toBeNull();
  });

  it('value only in markup or prose', () => {
    const s = '<p>The service listens on port 8080.</p>';
    expect(planFix(s, TITLE, { subject: 'payments runbook', attribute: 'port', value: '8080' }, '9090')).toBeNull();
  });

  it.each(['x]]>y', '90\n90', '', 'x'.repeat(121)])('unsafe new value %j', (v) => {
    const s = '<p>Port: 8080</p>';
    expect(planFix(s, TITLE, factOf(s, '8080'), v)).toBeNull();
  });

  it.each([['90<b>90', '90&lt;b&gt;90'], ['a&b', 'a&amp;b']])('markup characters in the new value %j are escaped', (v, written) => {
    const s = '<p>Port: 8080</p>';
    expect(planFix(s, TITLE, factOf(s, '8080'), v)?.storage).toBe(`<p>Port: ${written}</p>`);
  });

  it('link: the value is also the link target', () => {
    const s = '<table><tr><td>Endpoint</td><td><a href="https://pay.internal/v1">https://pay.internal/v1</a></td></tr></table>';
    expect(planFix(s, TITLE, factOf(s, 'https://pay.internal/v1'), 'https://pay.internal/v2')).toBeNull();
  });

  it('untouched remainder', () => {
    const s = `<h2>Ops</h2>${code('A=1')}<p>Port: 8080</p><p>Owner: team-pay</p>`;
    const plan = planFix(s, TITLE, factOf(s, '8080'), '9090')!;
    const i = s.indexOf('8080');
    expect(plan.storage.slice(0, i)).toBe(s.slice(0, i));
    expect(plan.storage.slice(i + 4)).toBe(s.slice(i + 4));
  });
});

describe('planFix: values written with entities', () => {
  it('&amp; in a label value is matched and written back escaped', () => {
    const s = '<p>Base URL: https://pay.internal/v1?a=1&amp;b=2</p>';
    expect(planFix(s, TITLE, factOf(s, 'https://pay.internal/v1?a=1&b=2'), 'https://pay.internal/v2?a=1&b=2')?.storage)
      .toBe('<p>Base URL: https://pay.internal/v2?a=1&amp;b=2</p>');
  });

  it('&nbsp; inside a table value', () => {
    const s = '<table><tr><td>Refund window</td><td>30&nbsp;days</td></tr></table>';
    expect(planFix(s, TITLE, factOf(s, '30 days'), '14 days')?.storage).toBe('<table><tr><td>Refund window</td><td>14 days</td></tr></table>');
  });

  it('a new value with & or < is escaped outside code', () => {
    const s = '<p>Owner: R&amp;D team</p>';
    expect(planFix(s, TITLE, factOf(s, 'R&D team'), 'Q&A <ops>')?.storage).toBe('<p>Owner: Q&amp;A &lt;ops&gt;</p>');
  });

  it('a value with & inside a code macro stays raw', () => {
    const s = code('BASE_URL=https://x.internal/?a=1&b=2');
    expect(planFix(s, TITLE, factOf(s, 'https://x.internal/?a=1&b=2'), 'https://x.internal/?a=1&b=3')?.storage)
      .toBe(code('BASE_URL=https://x.internal/?a=1&b=3'));
  });

  it('a line break or CDATA end in the new value is still refused', () => {
    const s = '<p>Port: 8080</p>';
    expect(planFix(s, TITLE, factOf(s, '8080'), '90\n90')).toBeNull();
    expect(planFix(s, TITLE, factOf(s, '8080'), '9]]>0')).toBeNull();
  });
});
