import type { Fact, ParsedPage } from '../types';

/** Different words people use for the same attribute → canonical attribute name. */
export const ATTRIBUTE_SYNONYMS: Record<string, string[]> = {
  port: ['порт', 'port number'],
  version: ['версия', 'ver'],
  url: ['endpoint', 'host', 'address', 'адрес', 'link'],
  owner: ['владелец', 'owned by', 'maintainer'],
  region: ['регион'],
  timeout: ['таймаут'],
  // Business facts: one company-wide value (or one per plan or region) that many pages repeat.
  'refund window': ['refund period', 'return window', 'returns window', 'money-back period', 'money-back guarantee', 'срок возврата'],
  'discount cap': ['max discount', 'maximum discount', 'discount limit', 'discount ceiling', 'максимальная скидка'],
  'response sla': ['first response sla', 'first response time', 'response time', 'sla response time'],
  'resolution sla': ['resolution time', 'time to resolution'],
  price: ['list price', 'monthly price', 'price per user', 'price per seat', 'цена'],
  pto: ['pto days', 'paid time off', 'vacation days', 'annual leave', 'holiday allowance', 'отпуск'],
  'notice period': ['notice', 'срок уведомления'],
  'payment terms': ['payment term', 'invoice terms'],
  'trial length': ['trial period', 'free trial', 'trial'],
};
/** Attributes that are company facts: stated without a plan or region, they are one value for the whole company. */
export const BUSINESS = new Set(['refund window', 'discount cap', 'response sla', 'resolution sla', 'price', 'pto', 'notice period', 'payment terms', 'trial length']);
/** Subject of a business fact that applies to everyone (registry rows with an empty "Applies to"). */
export const COMPANY = 'company';
const SYNONYM_INDEX = new Map(Object.entries(ATTRIBUTE_SYNONYMS).flatMap(([canon, alts]) => [canon, ...alts].map((a) => [a, canon] as const)));

/** Headings too generic to identify what a fact is about: the page title is used instead. */
const GENERIC_HEADINGS = new Set([
  'overview', 'summary', 'introduction', 'notes', 'details', 'background', 'description', 'context',
  // Section names every templated runbook repeats, and environment names used as table rows.
  'rollback', 'deployment', 'deploy', 'setup', 'installation', 'configuration', 'config', 'monitoring', 'alerts', 'alerting',
  'troubleshooting', 'contacts', 'contact', 'ownership', 'owners', 'owner', 'faq', 'prerequisites', 'steps', 'links',
  'resources', 'architecture', 'dependencies', 'access', 'support', 'escalation', 'on-call', 'oncall', 'history',
  'changelog', 'status', 'team', 'usage', 'getting started', 'how to', 'environment', 'environments',
  'production', 'prod', 'staging', 'stage', 'dev', 'development', 'test', 'testing', 'qa', 'uat', 'sandbox', 'preview', 'local',
  'обзор', 'описание', 'введение', 'откат', 'деплой', 'настройка', 'мониторинг', 'контакты', 'окружение',
]);
const KNOWN_ATTRIBUTES = new Set(Object.keys(ATTRIBUTE_SYNONYMS));
/** First-column headers of option tables: the rows are settings of the page's own component, not shared names. */
const OPTION_COLUMNS = new Set(['name', 'option', 'options', 'parameter', 'parameters', 'param', 'property', 'properties',
  'setting', 'settings', 'key', 'field', 'argument', 'flag', 'config', 'configuration']);
/** Values that look like settings (numbers, versions, URLs, hosts): free-text labels with these are worth comparing. */
const TYPED_VALUE = /^(v?\d+(\.\d+)*|https?:\/\/\S+|[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?)$/i;

export const MAX_VALUE = 120;
const EDGE_PUNCT = /^[\s"'`*:.,;()[\]]+|[\s"'`*:.,;()[\]]+$/g;

export const normKey = (s: string) => s.toLowerCase().replace(EDGE_PUNCT, '').replace(/\s+/g, ' ');
const normAttribute = (s: string) => {
  const k = normKey(s);
  return SYNONYM_INDEX.get(k) ?? k;
};

export function normalizeValue(v: string): string {
  let s = v.trim();
  while (/^(["'`]).*\1$/s.test(s) && s.length >= 2) s = s.slice(1, -1).trim();
  s = s.replace(/[.,;:!]+$/, '').toLowerCase().replace(/\s+/g, ' ').replace(/^v(?=\d)/, '');
  if (s.length > 1) s = s.replace(/\/+$/, '');
  return businessValue(s) ?? s;
}

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fourteen: 14, thirty: 30 };
const num = (n: string) => String(Number(n.replace(/,/g, '')));
/** Money, percentages and durations in one spelling: "$49.00/month" = "49 USD", "two weeks" = "14-day". */
function businessValue(s: string): string | null {
  const per = s.replace(/\s*(?:\/|per)\s*(?:mo|month|user|seat|year|yr)\b.*$/, '').trim();
  const cur: Record<string, string> = { $: 'usd', usd: 'usd', '€': 'eur', eur: 'eur', '£': 'gbp', gbp: 'gbp' };
  let m = /^(?:us)?([$€£])\s?(\d[\d,]*(?:\.\d+)?)$/.exec(per) ?? /^(\d[\d,]*(?:\.\d+)?)\s?(usd|eur|gbp|\$|€|£)$/.exec(per);
  if (m) return /^\d/.test(m[1]) ? `${num(m[1])} ${cur[m[2]]}` : `${num(m[2])} ${cur[m[1]]}`;
  if ((m = /^(\d+(?:\.\d+)?)\s?%$/.exec(s))) return `${num(m[1])}%`;
  m = /^(\d+|[a-z]+)[\s-]?(?:calendar |business )?(days?|hours?|hrs?|h|weeks?|months?)$/.exec(s);
  const n = m ? (/^\d/.test(m[1]) ? Number(m[1]) : WORDS[m[1]]) : undefined;
  if (!m || n === undefined) return null;
  const unit = m[2].startsWith('h') ? 'hours' : m[2].startsWith('w') ? 'days' : m[2].startsWith('m') ? 'months' : 'days';
  return `${m[2].startsWith('w') ? n * 7 : n} ${unit}`;
}

/** Sentence forms that state a current setting of the page's own component. */
const PROSE_FORMS: [string, RegExp][] = [
  ['port', /\b(?:listens|runs|is served|is exposed|is available|binds|serves)\s+on\s+port\s+(\d{2,5})\b|\bport\s+is\s+(\d{2,5})\b|на порту\s+(\d{2,5})\b/i],
  ['timeout', /\btimeout\s+is\s+(\d+\s?(?:ms|s|sec|seconds|min|minutes))\b/i],
  ['version', /\bcurrent version\s+is\s+(v?\d+(?:\.\d+)+)\b/i],
  // How long a customer may ask for a refund, not how long a refund takes ("processed within 30 days").
  ['refund window', /\b(?:request a refund|ask for a refund|get a refund|refunds? (?:is|are) (?:accepted|available)|return (?:it|them|items?|products?))\s+within\s+(\d+\s+(?:calendar\s+|business\s+)?days)\b|\brefund (?:window|period) is\s+(\d+\s+days)\b/i],
];
/** Sentences about the past or a change: their values are not the current setting. */
export const HISTORY = /\b(was|were|used to|previously|formerly|old|deprecated|no longer|instead of|replaced|until|before|migrat\w*|changed|moved)\b|раньше|ранее|был[аио]?(?![а-яё])/i;

const COMPONENT_NAME =/^\S+( \S+)? (service|api|gateway|server|database|db|cluster|queue|broker|worker|cache|proxy)$/;

export const REGISTRY_COLUMNS = { fact: ['fact'], value: ['value'], applies: ['applies to', 'applies', 'scope', 'for'], owner: ['owner'], from: ['effective from', 'effective', 'from'], why: ['why', 'reason', 'rationale'] };
const registryTable = (t: ParsedPage['tables'][number]) => {
  const h = (t.header ?? []).map(normKey);
  const col = (names: string[]) => h.findIndex((x) => names.includes(x));
  const c = Object.fromEntries(Object.entries(REGISTRY_COLUMNS).map(([k, names]) => [k, col(names)])) as Record<keyof typeof REGISTRY_COLUMNS, number>;
  return c.fact >= 0 && c.value >= 0 ? c : null;
};
/** A page with a "Fact | Value" table is a fact registry: the owning team's approved values, which win over copies. */
export const isRegistry = (parsed: ParsedPage) => parsed.tables.some((t) => registryTable(t));

export type RegistryRow = { fact: string; value: string; applies: string; owner: string; from: string; at: number; attribute: string; subject: string; /** The owner's reason, when the registry has a Why column. */ why: string };
/** Every usable registry row, in page order. `at` is the effective date (-Infinity when none: in force from the start). */
export function registryRows(parsed: ParsedPage): RegistryRow[] {
  return parsed.tables.flatMap((t) => {
    const c = registryTable(t);
    if (!c) return [];
    return t.rows.flatMap((row) => {
      const cell = (i: number) => (i >= 0 ? (row[i] ?? '').trim() : '');
      const [fact, value, applies, owner, from, why] = [cell(c.fact), cell(c.value), cell(c.applies), cell(c.owner), cell(c.from), cell(c.why)];
      const attribute = normAttribute(fact);
      if (!attribute || !value || value.length > MAX_VALUE) return [];
      const at = from ? Date.parse(from) : -Infinity;
      return Number.isNaN(at) ? [] : [{ fact, value, applies, owner, from, at, attribute, subject: applies ? normKey(applies) : COMPANY, why }];
    });
  });
}
const keyOf = (r: RegistryRow) => `${r.subject}|${r.attribute}`;

/** Per fact and audience, the row in force at `now`: the latest "Effective from" not in the future (a later row wins a tie). */
export function rowsInForce(rows: RegistryRow[], now: Date): RegistryRow[] {
  const best = new Map<string, RegistryRow>();
  for (const r of rows) if (r.at <= now.getTime() && (!best.has(keyOf(r)) || r.at >= best.get(keyOf(r))!.at)) best.set(keyOf(r), r);
  return [...best.values()];
}

function registryFacts(parsed: ParsedPage, now: Date): Fact[] {
  return rowsInForce(registryRows(parsed), now).map((r) => ({
    subject: r.subject, attribute: r.attribute, value: r.value, normValue: normalizeValue(r.value),
    excerpt: `Registry: ${r.fact} = ${r.value}${r.applies ? ` for ${r.applies}` : ''}${r.owner ? `; owner ${r.owner}` : ''}${r.from ? `; from ${r.from}` : ''}${r.why ? `; why: ${r.why}` : ''}`.slice(0, 320),
  }));
}

/** Registry rows that take effect after `now`, said in one line each. */
export function scheduledChanges(parsed: ParsedPage, now: Date): string[] {
  return registryRows(parsed).filter((r) => r.at > now.getTime())
    .map((r) => `${r.fact}${r.applies ? ` for ${r.applies}` : ''} changes to ${r.value} on ${r.from}${r.owner ? ` (owner ${r.owner})` : ''}`);
}

export function extractFacts(parsed: ParsedPage, title: string, now = new Date()): Fact[] {
  if (isRegistry(parsed)) return registryFacts(parsed, now);
  const titleSubject = normKey(title);
  // A component is named by one token ("payments-api", "ledger"). A heading of several words ("Create a release
  // branch", "Public interfaces") is a section of this page, so its facts are about the page itself (real Apache
  // docs, 2026-12-09: release and proposal templates repeat such sections with their own values).
  // A short name ending in a component word ("Payments Service", "Auth Gateway") is a component too.
  const shared = (s: string) => !/\s/.test(s) || COMPONENT_NAME.test(s);
  const subjectOf = (heading: string) => {
    const s = normKey(heading);
    return s.length < 3 || GENERIC_HEADINGS.has(s) || !shared(s) ? titleSubject : s;
  };
  // A table row names a shared thing only if it is a component name and the table is not a list of this page's options.
  const rowSubject = (cell: string, optionTable: boolean) => {
    const s = normKey(cell);
    if (optionTable || !shared(s)) return `${titleSubject} / ${s}`;
    return subjectOf(cell);
  };
  // A business fact on a line of its own is company-wide; per-plan values belong in a table with one row per plan.
  // ponytail: a "Premium" heading above "Response SLA: 4h" is read as company-wide; add heading audiences if pages do that.
  const lineSubject = (heading: string, label: string) => (BUSINESS.has(normAttribute(label)) ? COMPANY : subjectOf(heading));
  const facts: Fact[] = [];
  // Tables and prose lines are mostly descriptions ("int | Request id"): keep known attributes and setting-like values.
  const worth = (attribute: string, value: string) => KNOWN_ATTRIBUTES.has(normAttribute(attribute)) || TYPED_VALUE.test(value.trim());
  const add = (subject: string, attribute: string, value: string, excerpt: string) => {
    const v = value.trim();
    const a = normAttribute(attribute);
    if (!v || v.length > MAX_VALUE || !a || !subject) return;
    // A business fact said about the page itself ("Refund window: 30 days" on a FAQ) is about the whole company.
    if (BUSINESS.has(a) && subject === titleSubject) subject = COMPANY;
    facts.push({ subject, attribute: a, value: v, normValue: normalizeValue(v), excerpt: excerpt.slice(0, 200) });
  };

  for (const t of parsed.tables) {
    if (t.header && t.header.length >= 2) {
      // Entity table: first column names the thing, other columns are its attributes.
      const optionTable = OPTION_COLUMNS.has(normKey(t.header[0]));
      for (const row of t.rows) {
        if (!row[0]) continue;
        const subject = rowSubject(row[0], optionTable);
        for (let i = 1; i < t.header.length; i++) if (worth(t.header[i], row[i] ?? '')) add(subject, t.header[i], row[i] ?? '', row.join(' | '));
      }
    } else if (!t.header) {
      for (const row of t.rows) if (row.length === 2 && worth(row[0], row[1])) add(lineSubject(t.heading, row[0]), row[0], row[1], row.join(': '));
    }
  }
  // Prose "Label: value" lines are noisy ("Note: …", "Status: Draft"): keep known attributes and setting-like values.
  for (const l of parsed.labelLines) {
    if (worth(l.label, l.value)) add(lineSubject(l.heading, l.label), l.label, l.value, `${l.label}: ${l.value}`);
  }
  for (const e of parsed.envVars) add(subjectOf(e.heading), e.name, e.value, `${e.name}=${e.value}`);
  // Running prose, only for a few attributes stated in a fixed form and only when the page says one value for it.
  // ponytail: fixed sentence forms for port/timeout/version; others need an NLP pass, add when recall data asks for it.
  const structured = new Set(facts.filter((f) => f.subject === titleSubject || f.subject === COMPANY).map((f) => f.attribute));
  const prose = new Map<string, { value: string; excerpt: string }[]>();
  for (const s of parsed.text.split(/(?<=[.!?])\s+/)) {
    if (HISTORY.test(s)) continue;
    for (const [attribute, re] of PROSE_FORMS) {
      const value = re.exec(s)?.slice(1).find(Boolean);
      if (value && !structured.has(attribute)) prose.set(attribute, [...(prose.get(attribute) ?? []), { value, excerpt: s }]);
    }
  }
  for (const [attribute, found] of prose)
    if (new Set(found.map((f) => normalizeValue(f.value))).size === 1) add(titleSubject, attribute, found[0].value, found[0].excerpt);
  // A page about one release or date ("Airflow 3.1 Test Plan", "September 2014 survey") describes that release only;
  // its siblings for other releases are not wrong. An edition marker ("Runbook v2") is not a release.
  // ponytail: such pages never conflict with anything; a dated page that restates a live setting is missed.
  if (title.split(/\s+/).some((t) => /\d/.test(t) && !/^v\d+$/i.test(t)))
    return facts.map((f) => (f.subject === titleSubject || BUSINESS.has(f.attribute) ? f : { ...f, subject: `${titleSubject} / ${f.subject}` }));
  return facts;
}

// A concrete value: a port or number, a version, a path or a host name.
const VAL = String.raw`(?:\d{2,5}\b|v?\d+(?:\.\d+)+|/[\w.-]+(?:/[\w.-]+)*|[\w-]+\.(?:internal|local|svc|com|net|io|org)\b)`;
const CLAIM_FORMS = [
  new RegExp(String.raw`\bfrom\s+(?:port\s+)?${VAL}\s+to\s+(?:port\s+)?${VAL}`, 'i'),
  new RegExp(String.raw`\b(?:switched|moved|migrated|changed)\b[^.]{0,60}?\bto\s+(?:port\s+)?${VAL}`, 'i'),
  new RegExp(String.raw`${VAL}[^.]{0,40}?\b(?:is|are|was|were|has been|have been)\s+(?:now\s+)?(?:deprecated|removed|no longer (?:used|supported))\b`, 'i'),
];

/** Sentences that state a change with a concrete value in them ("switched from port 8080 to 9090", "/v1/pay is
 *  deprecated"): Verity cannot compare them, so they never make a conflict; they are shown as "check the source".
 *  ponytail: three fixed forms, short sentences, no links; a wider net was 14% of real pages, mostly noise. */
export function uncheckedClaims(text: string): string[] {
  return text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim())
    .filter((s) => s.length <= 200 && !/https?:\/\//i.test(s) && CLAIM_FORMS.some((re) => re.test(s)))
    .slice(0, 3);
}
