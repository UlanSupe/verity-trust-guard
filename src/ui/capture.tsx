import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, Inline, Label, Link, SectionMessage, Spinner, Stack, Strong, Text, Textfield } from '@forge/react';
import { invoke } from '@forge/bridge';

type Proposal = { fact: string; applies: string; owner: string; current: string; value: string; from: string; why: string; registryPageId: string; registryTitle: string };

function Row({ p }: { p: Proposal }) {
  const [from, setFrom] = useState(p.from);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; url?: string } | null>(null);
  const add = async () => {
    setBusy(true);
    try {
      const r = (await invoke('addToRegistry', { ...p, from })) as { version: number; url: string };
      setMsg({ ok: true, text: `Added to ${p.registryTitle} (version ${r.version}). Verity rescans the pages that repeat it.`, url: r.url });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box xcss={{ padding: 'space.100', borderColor: 'color.border', borderWidth: 'border.width', borderStyle: 'solid', borderRadius: 'border.radius' }}>
      <Stack space="space.100">
        <Text><Strong>{p.fact}{p.applies ? ` for ${p.applies}` : ''}</Strong>: {p.current} → <Strong>{p.value}</Strong> (owner {p.owner || 'not set'})</Text>
        <Text size="small" color="color.text.subtle">{p.why}</Text>
        {msg ? (
          <SectionMessage appearance={msg.ok ? 'success' : 'error'}><Text>{msg.text} {msg.url ? <Link href={msg.url}>Open the registry</Link> : null}</Text></SectionMessage>
        ) : (
          <Inline space="space.100" alignBlock="end">
            <Box xcss={{ width: '180px' }}><Stack space="space.050">
              <Label labelFor={`from-${p.fact}-${p.applies}`}>Effective from (YYYY-MM-DD, empty = now)</Label>
              <Textfield id={`from-${p.fact}-${p.applies}`} value={from} onChange={(e) => setFrom(e.target.value)} />
            </Stack></Box>
            <Button appearance="primary" isDisabled={busy} onClick={add}>{busy ? 'Adding…' : `Add to ${p.registryTitle}`}</Button>
          </Inline>
        )}
      </Stack>
    </Box>
  );
}

function App() {
  const [list, setList] = useState<Proposal[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { invoke('captureProposals').then((r) => setList(r as Proposal[])).catch((e) => setErr(String(e?.message ?? e))); }, []);
  if (err) return <SectionMessage appearance="error"><Text>{err}</Text></SectionMessage>;
  if (!list) return <Spinner label="Reading this page" />;
  if (!list.length) return <Text>No decision on this page changes a fact in your registry. Verity reads sentences like "the refund window moves to 21 days from 2027-01-01".</Text>;
  return (
    <Stack space="space.150">
      <Text>This page decides {list.length} change{list.length > 1 ? 's' : ''} to approved values. Add the ones that are final; each becomes a dated row in the registry, written as you.</Text>
      {list.map((p) => <Row key={`${p.registryPageId}|${p.fact}|${p.applies}`} p={p} />)}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
