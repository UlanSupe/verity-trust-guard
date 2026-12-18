import { describe, expect, it } from 'vitest';
import { BUSINESS_REPLIES, DEMO_ISSUES, loadDemo, type Call } from './demo.ts';
import { extractFacts, isRegistry } from '../engine/facts';
import { parsePage } from '../engine/parse';
import { demoPages } from './demo.ts';

/** In-memory Jira + Confluence behind the same REST paths the loader uses. */
function fakeSite(opts: { resolutionOnTransition?: boolean; spaces?: Record<string, string>; doneName?: string } = {}) {
  const issues: { key: string; summary: string; status: string; resolution: string | null; description?: unknown; comments: string[] }[] = [];
  const pages: { spaceId: string; title: string; body: string }[] = [];
  const spaces = opts.spaces ?? { PAYDEMO: '42' };
  const log: string[] = [];
  let inFlightStory = 0;
  let maxInFlightStory = 0;
  const call: Call = async (method, path, body: any) => {
    log.push(`${method} ${path}`);
    let m: RegExpMatchArray | null;
    if (method === 'GET' && (m = path.match(/^\/wiki\/api\/v2\/spaces\?keys=(\w+)$/)))
      return { results: spaces[m[1]] ? [{ id: spaces[m[1]] }] : [] };
    if (method === 'GET' && (m = path.match(/^\/rest\/api\/3\/project\/(\w+)$/))) {
      if (m[1] !== 'PAY') throw Object.assign(new Error('404'), { status: 404 });
      return { key: 'PAY' };
    }
    if (method === 'POST' && path === '/rest/api/3/search/jql') {
      const want = body.jql.match(/"\\"(.+)\\""/)[1];
      return { issues: issues.filter((i) => i.summary === want).map((i) => ({ key: i.key, fields: { summary: i.summary } })) };
    }
    if (method === 'POST' && path === '/rest/api/3/issue') {
      const key = `PAY-${issues.length + 1}`;
      issues.push({ key, summary: body.fields.summary, status: 'To Do', resolution: null, description: body.fields.description, comments: [] });
      return { key };
    }
    if ((m = path.match(/^\/rest\/api\/3\/issue\/(PAY-\d+)(.*)$/))) {
      const issue = issues.find((i) => i.key === m![1])!;
      if (method === 'GET' && m[2] === '?fields=resolution') return { fields: { resolution: issue.resolution ? { name: issue.resolution } : null } };
      if (method === 'GET' && m[2] === '/transitions') return { transitions: [{ id: '31', to: { statusCategory: { key: 'done' } } }] };
      if (method === 'POST' && m[2] === '/transitions') {
        if (body.fields && !opts.resolutionOnTransition) throw new Error('400 resolution is not on the screen');
        issue.status = 'Done';
        issue.resolution = body.fields?.resolution?.name ?? opts.doneName ?? 'Done';
        return null;
      }
      if (method === 'PUT' && m[2] === '') { issue.resolution = body.fields.resolution.name; return null; }
      if (method === 'GET' && m[2] === '/comment?maxResults=1') return { total: issue.comments.length };
      if (method === 'POST' && m[2] === '/comment') { issue.comments.push(body.body.content[0].content[0].text); return { id: '1' }; }
    }
    if (method === 'GET' && (m = path.match(/^\/wiki\/api\/v2\/spaces\/(\d+)\/pages\?title=(.+)$/)))
      return { results: pages.filter((p) => p.spaceId === m![1] && p.title === decodeURIComponent(m![2])) };
    if (method === 'GET' && (m = path.match(/^\/wiki\/api\/v2\/spaces\/(\d+)\/pages\?limit=250$/)))
      return { results: pages.filter((p) => p.spaceId === m![1]).map((p) => ({ title: p.title })) };
    if (method === 'POST' && path === '/wiki/api/v2/pages') {
      const story = !BACKGROUND_TITLES.has(body.title);
      if (story) inFlightStory++;
      maxInFlightStory = Math.max(maxInFlightStory, inFlightStory);
      await new Promise((r) => setTimeout(r, 0));
      if (story) inFlightStory--;
      pages.push({ spaceId: body.spaceId, title: body.title, body: body.body.value });
      return { id: String(pages.length) };
    }
    throw new Error(`unexpected ${method} ${path}`);
  };
  return { call, issues, pages, log, maxStory: () => maxInFlightStory };
}

const ALL = demoPages({ epic: 'x', refunds: 'x', missing: 'x' }).length;
const BACKGROUND_TITLES = new Set(demoPages({ epic: 'x', refunds: 'x', missing: 'x' }).filter((p) => p.background).map((p) => p.title));

describe('demoPages', () => {
  it('has 39 pages, including the Payments FAQ trap and the fact registry', () => {
    const titles = demoPages({ epic: 'x', refunds: 'x', missing: 'x' }).map((p) => p.title);
    expect(titles).toHaveLength(39);
    expect(titles).toContain('Company Fact Registry');
    expect(titles).toContain('Payments FAQ');
  });
});

describe('business story', () => {
  const today = new Date('2026-12-14T09:00:00Z');
  const pages = demoPages({ epic: 'x', refunds: 'x', missing: 'x' }, today);
  const facts = (title: string) => extractFacts(parsePage(pages.find((p) => p.title === title)!.storage), title, today);

  it('the registry changed the refund window and the discount cap today, and changes the Premium SLA in 30 days', () => {
    const registry = pages.find((p) => p.title === 'Company Fact Registry')!;
    expect(isRegistry(parsePage(registry.storage))).toBe(true);
    expect(facts('Company Fact Registry')).toEqual(expect.arrayContaining([
      expect.objectContaining({ subject: 'company', attribute: 'refund window', value: '14 days' }),
      expect.objectContaining({ subject: 'company', attribute: 'discount cap', value: '15%' }),
      expect.objectContaining({ subject: 'premium', attribute: 'response sla', value: '4 hours' }),
    ]));
    expect(registry.storage).toContain('2026-12-14');
    expect(registry.storage).toContain('2027-01-13');
  });

  it('Sales, Support and HR pages repeat registry facts, some out of date; Pricing agrees in its own spelling', () => {
    expect(facts('Sales FAQ')).toEqual(expect.arrayContaining([
      expect.objectContaining({ subject: 'company', attribute: 'refund window', value: '30 days' }),
      expect.objectContaining({ subject: 'company', attribute: 'discount cap', value: '20%' })]));
    expect(facts('Support Macros')).toEqual([expect.objectContaining({ subject: 'company', attribute: 'refund window', value: '30 days' })]);
    expect(facts('Employee Handbook')).toEqual([expect.objectContaining({ attribute: 'pto', value: '20 days' })]);
    expect(facts('Pricing')).toEqual([expect.objectContaining({ subject: 'pro', attribute: 'price', normValue: '49 usd' })]);
  });

  it('the loader adds one customer reply to each support issue, once', async () => {
    const site = fakeSite();
    await loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'PAYDEMO' });
    await loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'PAYDEMO' });
    for (const { summary, comment } of BUSINESS_REPLIES)
      expect(site.issues.find((i) => i.summary === summary)!.comments).toEqual([comment]);
  });
});

describe('loadDemo', () => {
  it('creates the issues and pages, and closes the epic as Won\'t Do', async () => {
    const site = fakeSite();
    const r = await loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'PAYDEMO' });
    expect(site.issues.map((i) => i.summary)).toEqual([...Object.values(DEMO_ISSUES), ...BUSINESS_REPLIES.map((b) => b.summary)]);
    expect(site.issues[0]).toMatchObject({ status: 'Done', resolution: "Won't Do" });
    expect(site.pages).toHaveLength(ALL);
    // The runbook links the real epic key, so the scan can find the abandoned work.
    expect(site.pages.find((p) => p.title === 'Payments API Runbook')!.body).toContain('PAY-1');
    expect(r).toEqual({ issues: ['PAY-1', 'PAY-2', 'PAY-3', 'PAY-4', 'PAY-5', 'PAY-6', 'PAY-7'], pagesCreated: ALL, pagesExisting: 0, pagesLeft: 0, wontDo: true, fxDone: true });
    // The fx-rates issue is finished after the pages exist, so the fx-rates page is the older side.
    expect(site.issues[3]).toMatchObject({ status: 'Done', resolution: 'Done' });
    expect(JSON.stringify(site.issues[3].description)).toContain('7204');
    const closedFx = site.log.findIndex((l) => l === 'POST /rest/api/3/issue/PAY-4/transitions');
    expect(closedFx).toBeGreaterThan(site.log.lastIndexOf('POST /wiki/api/v2/pages'));
  });

  it('is idempotent: a second run reuses issues and pages', async () => {
    const site = fakeSite();
    await loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'PAYDEMO' });
    const r = await loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'PAYDEMO' });
    expect(site.issues).toHaveLength(4 + BUSINESS_REPLIES.length);
    expect(site.pages).toHaveLength(ALL);
    expect(r).toMatchObject({ pagesCreated: 0, pagesExisting: ALL, wontDo: true });
  });

  it('sets the resolution after the transition when the workflow has no resolution screen', async () => {
    const site = fakeSite({ resolutionOnTransition: false });
    await loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'PAYDEMO' });
    expect(site.issues[0].resolution).toBe("Won't Do");
    expect(site.log).toContain('PUT /rest/api/3/issue/PAY-1');
  });

  it('a site in another language (resolution "Готово") still counts the fx-rates issue as done', async () => {
    const site = fakeSite({ doneName: 'Готово' });
    const r = await loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'PAYDEMO' });
    expect(r.fxDone).toBe(true);
    expect(site.issues[3].resolution).toBe('Готово');
  });

  it('stops before the time budget, says how many pages are left, and finishes on the next run', async () => {
    const site = fakeSite();
    let t = 0;
    const now = () => (t += 1000); // every clock read moves time on by a second
    const first = await loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'PAYDEMO' }, { budgetMs: 3000, now });
    expect(first.pagesLeft).toBeGreaterThan(0);
    expect(first.pagesCreated + first.pagesLeft).toBe(ALL);
    // fx-rates must not be finished while pages are missing: they have to be the older side.
    expect(first.fxDone).toBe(false);
    expect(site.issues[3].status).toBe('To Do');
    const second = await loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'PAYDEMO' });
    expect(second).toMatchObject({ pagesLeft: 0, fxDone: true });
    expect(site.pages).toHaveLength(ALL);
  });

  it('creates story pages one at a time in list order, so each newer page really is newer', async () => {
    const site = fakeSite();
    await loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'PAYDEMO' });
    expect(site.maxStory()).toBe(1);
    const story = demoPages({ epic: 'x', refunds: 'x', missing: 'x' }).filter((p) => !p.background).map((p) => p.title);
    expect(site.pages.map((p) => p.title).filter((t) => story.includes(t))).toEqual(story);
  });

  it('rejects unknown or malformed keys before writing anything', async () => {
    const site = fakeSite();
    await expect(loadDemo(site.call, { projectKey: 'PAY', spaceKey: 'NOPE' })).rejects.toThrow('Space NOPE not found or not visible to you: create an empty space with this key first');
    await expect(loadDemo(site.call, { projectKey: 'NOPE', spaceKey: 'PAYDEMO' })).rejects.toThrow('Jira project NOPE not found or not visible to you: create a Jira project with this key first');
    await expect(loadDemo(site.call, { projectKey: 'pay"; drop', spaceKey: 'PAYDEMO' })).rejects.toThrow('project key');
    expect(site.log.filter((l) => !l.startsWith('GET'))).toEqual([]);
  });
});
