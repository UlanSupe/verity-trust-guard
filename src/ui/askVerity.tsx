import React, { useEffect, useState } from 'react';
import { Button } from '@forge/react';
import { rovo, view } from '@forge/bridge';
import { askPrompt } from './format';

/** Opens Rovo chat with the Verity agent and a question about this page or work item; hidden on sites without Rovo. */
export function AskVerity({ issueText }: { issueText?: string }) {
  const [prompt, setPrompt] = useState<string>();
  useEffect(() => {
    rovo.isEnabled()
      .then(async (on) => (on ? setPrompt(askPrompt(((await view.getContext()) as { extension?: object }).extension ?? {}, issueText)) : undefined))
      .catch(() => undefined);
  }, [issueText]);
  if (!prompt) return null;
  return <Button appearance="subtle" onClick={() => rovo.open({ type: 'forge', agentKey: 'verity-agent', agentName: 'Verity', prompt })}>Ask Verity</Button>;
}
