import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, DynamicTable, Heading, Inline, Link, Lozenge, ProgressBar, SectionMessage, Spinner, Stack, Strong, Text, User,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { LOZENGE, agentLine, editedLabel, stalePageOf } from './format';
import type { PublicConflict } from '../access/visibility';
import { FixButton } from './fixButton';

type Health = {
  index: number | null;
  counts: { trusted: number; warn: number; risk: number };
  riskPages: { pageId: string; title: string; url: string; trustScore: number; status: 'warn' | 'risk'; topWarning: string;
    version: number | null; verifiedVersion: number | null; lastModified: string }[];
  conflicts: PublicConflict[];
  progress: { total: number; done: number };
  decisions: {
    queue: { conflictId: number; label: string; subject: string; sides: { value: string; pages: string[] }[]; hidden: boolean; days: number; overdue: boolean;
      waiting: string[]; downstream: string[]; ask?: { accountId: string; name?: string } }[];
    bottlenecks: { accountId: string; decisions: number; waiting: number }[];
  };
  candidates: { registryPageId: string | null; items: { fact: string; value: string; applies: string; pages: { title: string; url: string }[] }[] };
  site: string;
};

const keys = (site: string, ks: string[]) => ks.slice(0, 6).map((k, i) => <React.Fragment key={k}>{i ? ', ' : ''}<Link href={`${site}/browse/${k}`}>{k}</Link></React.Fragment>);

/** Open conflicts with the work that talks about them, most waiting work first, and the people to ask. */
function Decisions({ h }: { h: Health }) {
  const { bottlenecks } = h.decisions;
  // Only disagreements that open work talks about; the rest are in Open conflicts below.
  const queue = h.decisions.queue.filter((q) => q.waiting.length);
  if (!queue.length) return null;
  const quiet = h.decisions.queue.length - queue.length;
  return (
    <Stack space="space.150">
      <Heading size="medium">Disagreements holding up work</Heading>
      {bottlenecks.filter((b) => b.waiting).slice(0, 3).map((b) => (
        <Inline key={b.accountId} space="space.050" alignBlock="center">
          <User accountId={b.accountId} />
          <Text>{`is the person to ask about ${b.decisions} disputed ${b.decisions === 1 ? 'fact' : 'facts'}; ${b.waiting} open work ${b.waiting === 1 ? 'item talks' : 'items talk'} about them`}</Text>
        </Inline>
      ))}
      {queue.slice(0, 6).map((q) => (
        <Box key={q.conflictId} padding="space.150" backgroundColor="color.background.neutral.subtle">
          <Stack space="space.050">
            <Inline space="space.100" alignBlock="center">
              <Strong>{`${q.label}${q.subject === 'company' ? '' : ` (${q.subject})`}`}</Strong>
              <Text>{[...q.sides.map((x) => `${x.value} in ${x.pages.join(', ')}`), ...(q.hidden ? ['a page you can\'t access'] : [])].join(' vs ')}</Text>
              <Lozenge appearance={q.overdue ? 'removed' : 'moved'}>{q.days < 1 ? 'new today' : `open ${q.days} ${q.days === 1 ? 'day' : 'days'}`}</Lozenge>
            </Inline>
            <Text>{`${q.waiting.length} open work ${q.waiting.length === 1 ? 'item talks' : 'items talk'} about it: `}{keys(h.site, q.waiting)}
              {q.downstream.length ? <>{'; they block '}{keys(h.site, q.downstream)}</> : null}</Text>
            {q.ask ? <Inline space="space.050" alignBlock="center"><Text>Ask</Text><User accountId={q.ask.accountId} /></Inline> : null}
          </Stack>
        </Box>
      ))}
      {quiet ? <Text color="color.text.subtle">{quiet === 1 ? '1 more disagreement has no open work item about it yet: see Open conflicts.' : `${quiet} more disagreements have no open work items about them yet: see Open conflicts.`}</Text> : null}
    </Stack>
  );
}

/** Facts two pages already agree on: one click makes each a registry row, so work items are checked against it. */
function Candidates({ h, onAdded }: { h: Health; onAdded: (t: string) => void }) {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const { registryPageId, items } = h.candidates;
  if (!items.length) return null;
  const add = async (fact: string, applies: string) => {
    setBusy(fact + applies);
    setErr('');
    try {
      const r = await invoke('addCandidate', { fact, applies }) as { version: number };
      onAdded(`${fact} added to the fact registry (version ${r.version}).`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };
  return (
    <Stack space="space.150">
      <Heading size="medium">Ready for the fact registry</Heading>
      <Text color="color.text.subtle">These pages already agree. Add the value to the registry and every work item is checked against it.</Text>
      {err ? <SectionMessage appearance="error"><Text>{err}</Text></SectionMessage> : null}
      {items.slice(0, 6).map((c) => (
        <Inline key={c.fact + c.applies} space="space.150" alignBlock="center" spread="space-between">
          <Text><Strong>{`${c.fact}${c.applies ? ` for ${c.applies}` : ''}: ${c.value}`}</Strong>{' · same in '}
            {c.pages.slice(0, 4).map((p, i) => <React.Fragment key={p.url}>{i ? ', ' : ''}<Link href={p.url}>{p.title}</Link></React.Fragment>)}</Text>
          {registryPageId ? <Button appearance="primary" isDisabled={!!busy} onClick={() => add(c.fact, c.applies)}>{busy === c.fact + c.applies ? 'Adding…' : 'Add to registry'}</Button> : null}
        </Inline>
      ))}
      {registryPageId ? null : <Text>No fact registry yet: create a page with a Fact | Value | Owner table (or load the demo data in Verity settings).</Text>}
    </Stack>
  );
}

function Stat({ label, value, appearance }: { label: string; value: number; appearance: 'success' | 'moved' | 'removed' }) {
  return (
    <Box padding="space.150" backgroundColor="color.background.neutral.subtle">
      <Stack space="space.050"><Heading size="large">{String(value)}</Heading><Lozenge appearance={appearance}>{label}</Lozenge></Stack>
    </Box>
  );
}

function App() {
  const [h, setH] = useState<Health | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [fixed, setFixed] = useState<Set<number>>(new Set());
  const load = () => invoke('getSpaceHealth').then((r) => setH(r as Health)).catch((e) => setError(String(e)));
  useEffect(() => { load(); }, []);

  const verdict = async (conflictId: number, v: 'confirmed' | 'dismissed') => {
    try {
      await invoke('recordVerdict', { conflictId, verdict: v });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!h) return <Spinner label="Loading space health" />;
  const scanning = h.progress.total > 0 && h.progress.done < h.progress.total;

  return (
    <Stack space="space.300">
      <Inline space="space.200" alignBlock="center">
        <Heading size="xlarge">Space trust {h.index ?? '—'}</Heading>
        <Text color="color.text.subtle">average of scanned pages you can see</Text>
      </Inline>
      {scanning ? (
        <Stack space="space.050">
          <Text>Scanned {h.progress.done} of {h.progress.total} pages</Text>
          <ProgressBar value={h.progress.done / h.progress.total} />
        </Stack>
      ) : null}
      <Inline space="space.200">
        <Stat label="Trusted" value={h.counts.trusted} appearance="success" />
        <Stat label="Warn" value={h.counts.warn} appearance="moved" />
        <Stat label="Risk" value={h.counts.risk} appearance="removed" />
      </Inline>

      {done ? <SectionMessage appearance="success"><Text>{done}</Text></SectionMessage> : null}
      <Decisions h={h} />
      <Candidates h={h} onAdded={(t) => { setDone(t); load(); }} />

      <Heading size="medium">Pages to fix first</Heading>
      <DynamicTable
        head={{ cells: [{ key: 'page', content: 'Page' }, { key: 'score', content: 'Trust' }, { key: 'agents', content: 'Agents are told' }, { key: 'why', content: 'Main problem' }] }}
        rows={h.riskPages.map((p) => ({
          key: p.pageId,
          cells: [
            { key: 'page', content: <Link href={p.url}>{p.title}</Link> },
            { key: 'score', content: <Lozenge appearance={LOZENGE[p.status]}>{`${p.trustScore} · ${p.status}`}</Lozenge> },
            { key: 'agents', content: (({ verdict, evidence }) => `${verdict} · ${evidence}`)(agentLine(p)) },
            { key: 'why', content: p.topWarning },
          ],
        }))}
        emptyView={<Text>No pages at risk.</Text>}
      />

      <Heading size="medium">Open conflicts</Heading>
      {h.conflicts.length ? h.conflicts.map((c) => (
        <Box key={c.id} padding="space.150" backgroundColor="color.background.neutral.subtle">
          <Inline space="space.200" alignBlock="center" spread="space-between">
            <Stack space="space.050">
              <Text>
                <Strong>{c.attribute}</Strong> of {c.subject}: <Strong>{c.mine.value}</Strong> in {c.mine.title}
                {'hidden' in c.other ? ' vs a page you can\'t access' : <> vs <Strong>{c.other.value}</Strong> in {c.other.title}</>}
              </Text>
              <Text size="small" color="color.text.subtle">{c.mine.title} {editedLabel(c.mine)}{'hidden' in c.other ? '' : `; ${c.other.title} ${editedLabel(c.other)}`}</Text>
              {c.askAccountId ? <Inline space="space.050" alignBlock="center"><Text>Ask</Text><User accountId={c.askAccountId} /></Inline> : null}
              {stalePageOf(c, fixed) ? <FixButton conflictId={c.id} pageId={stalePageOf(c, fixed)!}
                onDone={(t) => { setFixed(new Set([...fixed, c.id])); setDone(t); load(); }} /> : null}
            </Stack>
            <Inline space="space.100">
              <Button appearance="subtle" onClick={() => verdict(c.id, 'confirmed')}>Confirm</Button>
              <Button appearance="subtle" onClick={() => verdict(c.id, 'dismissed')}>Dismiss</Button>
            </Inline>
          </Inline>
        </Box>
      )) : <Text>No open conflicts.</Text>}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
