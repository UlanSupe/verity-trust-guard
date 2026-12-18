import React, { useState } from 'react';
import { Box, Button, Inline, Link, SectionMessage, Stack, Strong, Text } from '@forge/react';
import { invoke } from '@forge/bridge';
type Preview = { before: string; after: string; sourceTitle: string; sourceUrl: string | null; baseVersion: number; previewId: string };

/** "Fix page" → preview of the exact change and its source → Apply writes a new version as the person. */
export function FixButton({ conflictId, pageId, onDone }: { conflictId: number; pageId: string; onDone: (text: string) => void }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const open = () => run(async () => setPreview((await invoke('previewFix', { conflictId, pageId })) as Preview));
  const apply = () => run(async () => {
    const r = (await invoke('applyFix', { conflictId, pageId, baseVersion: preview!.baseVersion, previewId: preview!.previewId })) as { version: number; verified: boolean };
    setPreview(null);
    onDone(`Page updated to version ${r.version}${r.verified ? ' and verified' : ''}. Undo from page history.`);
  });

  if (!preview) return (
    <Stack space="space.050">
      <Button appearance="primary" isDisabled={busy} onClick={open}>Fix page</Button>
      {error ? <Text size="small" color="color.text.danger">{error}</Text> : null}
    </Stack>
  );
  return (
    <Box padding="space.100" backgroundColor="color.background.accent.green.subtlest">
      <Stack space="space.050">
        <Text><Strong>Before</Strong>  {preview.before}</Text>
        <Text><Strong>After</Strong>  {preview.after}</Text>
        <Text size="small">Source: {preview.sourceUrl ? <Link href={preview.sourceUrl}>{preview.sourceTitle}</Link> : preview.sourceTitle}</Text>
        {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
        <Inline space="space.100">
          <Button appearance="primary" isDisabled={busy} onClick={apply}>Apply</Button>
          <Button appearance="subtle" isDisabled={busy} onClick={() => setPreview(null)}>Cancel</Button>
        </Inline>
      </Stack>
    </Box>
  );
}
