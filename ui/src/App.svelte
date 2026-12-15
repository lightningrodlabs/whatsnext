<script lang="ts">
  import { onDestroy, onMount, setContext, untrack } from 'svelte';
  import { AppWebsocket, type ActionHashB64, type AgentPubKey, type AppClient } from '@holochain/client';
  import { WeaveClient, initializeHotReload, isWeaveContext } from '@theweave/api';
  import { clientContext, storeContext, weaveContext } from './contexts';
  import { connectClient } from './connect';
  import { appletServices } from './we';
  import { isSteward } from './steward';
  import { WhatsnextClient } from './whatsnext-client';
  import { WhatsnextStore } from './stores/whatsnext.svelte';
  import RoundList from './lib/RoundList.svelte';
  import RoundSetup from './lib/RoundSetup.svelte';
  import './shoelace';

  type View = { view: 'list' } | { view: 'setup' } | { view: 'round'; roundHash: ActionHashB64 };

  let client: AppClient | undefined = $state();
  let store: WhatsnextStore | undefined = $state();
  let error: string | undefined = $state();
  let view = $state<View>({ view: 'list' });
  let weaveClient: WeaveClient | undefined;

  setContext(clientContext, { get client() { return client; } });
  setContext(storeContext, { get store() { return store; } });
  // profilesClient only exists inside Moss (weaveClient.renderInfo, narrowed
  // to the applet-view case in onMount below). hc-spin dev never sets
  // weaveClient, so this getter returns undefined there and AgentAvatar falls
  // back to identicons.
  setContext(weaveContext, {
    get profilesClient() {
      return weaveClient?.renderInfo.type === 'applet-view'
        ? weaveClient.renderInfo.profilesClient
        : undefined;
    },
  });

  onMount(async () => {
    try {
      // Ordering lives in connect.ts and is unit-tested there: hot reload
      // must be initialised before isWeaveContext() is consulted, or Moss is
      // never detected in start:moss.
      client = await connectClient({
        isDev: import.meta.env.DEV,
        isWeaveContext,
        initializeHotReload,
        connectWeave: async () => {
          weaveClient = await WeaveClient.connect(appletServices);
          if (weaveClient.renderInfo.type !== 'applet-view')
            throw new Error('Unsupported view');
          return weaveClient.renderInfo.appletClient;
        },
        connectWebsocket: () => AppWebsocket.connect({ defaultTimeout: 240000 }),
      });

      // Outside Moss everyone is a steward and the group size is the scorers seen.
      let amSteward = true;
      let getPeers: () => Promise<AgentPubKey[]> = async () => [];
      const weave = weaveClient;
      if (weave) {
        try {
          amSteward = isSteward(await weave.myAccountabilitiesPerGroup());
        } catch (e) {
          console.warn('whatsnext: could not read the Moss roles', e);
          amSteward = false;
        }
        getPeers = () => weave.appletParticipants();
      }
      store = new WhatsnextStore(new WhatsnextClient(client), amSteward, getPeers);
    } catch (e) {
      error = String(e);
    }
  });

  const openHash = $derived(view.view === 'round' ? view.roundHash : undefined);
  const openRound = $derived(store?.rounds.find((r) => r.originalHash === openHash));

  // One sync loop at a time, restarted when the open round changes.
  let stop: (() => void) | undefined;
  $effect(() => {
    if (!store) return;
    const current = store;
    const roundHash = openHash;
    untrack(() => {
      stop?.();
      stop = current.start(roundHash);
    });
  });
  onDestroy(() => stop?.());

  const open = (roundHash: ActionHashB64) => (view = { view: 'round', roundHash });
  const showList = () => (view = { view: 'list' });
</script>

{#if error}
  <p class="error">{error}</p>
{:else if store}
  <main>
    {#if view.view === 'list'}
      <RoundList onopen={open} onnew={() => (view = { view: 'setup' })} />
    {:else if view.view === 'setup'}
      <RoundSetup oncreated={open} oncancel={showList} />
    {:else}
      <sl-button size="small" onclick={showList}>Back to rounds</sl-button>
      <h2>{openRound?.entry.title ?? ''}</h2>
    {/if}
  </main>
{:else}
  <p>Connecting…</p>
{/if}

<style>
  main {
    max-width: 960px;
    margin: 0 auto;
    padding: 1rem;
  }
  .error {
    color: var(--sl-color-danger-600);
    padding: 1rem;
  }
</style>
