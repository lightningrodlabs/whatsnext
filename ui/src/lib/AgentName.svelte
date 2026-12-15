<script lang="ts">
  import { getContext } from 'svelte';
  import { decodeHashFromBase64, type AgentPubKeyB64 } from '@holochain/client';
  import type { ProfilesClient } from '@holochain-open-dev/profiles';
  import { weaveContext } from '../contexts';
  import { agentName } from '../avatar/name';
  import { cachedAgentProfile } from '../avatar/profile-cache';
  import type { ProfileLike } from '../avatar/source';

  // The person's name as text. The profile comes from the same cache as in AgentAvatar,
  // so the two together fetch it once. `agentName` decides the text.
  let { agent }: { agent: AgentPubKeyB64 } = $props();

  const weave = getContext<{ profilesClient?: ProfilesClient } | undefined>(weaveContext);

  let profile = $state<ProfileLike | undefined>(undefined);

  $effect(() => {
    const client = weave?.profilesClient;
    const forAgent = agent;
    if (!client) {
      profile = undefined;
      return;
    }
    let cancelled = false;
    cachedAgentProfile(client, decodeHashFromBase64(forAgent)).then((entry) => {
      if (!cancelled) profile = entry;
    });
    return () => {
      cancelled = true;
    };
  });
</script>

<span class="agent-name">{agentName(profile, agent)}</span>
