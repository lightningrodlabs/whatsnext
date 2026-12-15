<script lang="ts">
  import { onDestroy, onMount, setContext, untrack } from 'svelte';
  import {
    AppWebsocket,
    decodeHashFromBase64,
    encodeHashToBase64,
    type ActionHashB64,
    type AgentPubKey,
    type AppClient,
    type DnaHash,
  } from '@holochain/client';
  import { WeaveClient, initializeHotReload, isWeaveContext } from '@theweave/api';
  import { clientContext, storeContext, weaveContext } from './contexts';
  import { connectClient } from './connect';
  import { appletServices, dnaHashOf } from './we';
  import { applyHints } from './theme';
  import { isSteward, membersOf, type Members } from './steward';
  import type { Statuses } from './presence';
  import { WhatsnextClient, type WhatsnextSignal } from './whatsnext-client';
  import { openWindowChannel } from './windows';
  import { WhatsnextStore } from './stores/whatsnext.svelte';
  import RoundList from './lib/RoundList.svelte';
  import RoundSetup from './lib/RoundSetup.svelte';
  import RoundView from './lib/RoundView.svelte';
  import './shoelace';

  type View = { view: 'list' } | { view: 'setup' } | { view: 'round'; roundHash: ActionHashB64 };

  let client: AppClient | undefined = $state();
  let store: WhatsnextStore | undefined = $state();
  let error: string | undefined = $state();
  let view = $state<View>({ view: 'list' });
  let weaveClient: WeaveClient | undefined;
  let dnaHash: DnaHash | undefined = $state();
  /** True when Moss opened one prioritization as an asset. There is no list to go back to. */
  let assetView = $state(false);
  let inMoss = $state(false);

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
    // Outside Moss there is no pocket, so the button does not show.
    get addToPocket() {
      const weave = weaveClient;
      const dna = dnaHash;
      if (!inMoss || !weave || !dna) return undefined;
      return (roundHash: string) => void weave.assets.assetToPocket({ hrl: [dna, decodeHashFromBase64(roundHash)] });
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

      // For pocket links. A failure here must not stop the tool.
      dnaHash = await dnaHashOf(client).catch(() => undefined);

      // Outside Moss everyone is a steward and the group size is the scorers seen.
      let amSteward = true;
      let members: Members = membersOf(null);
      let statuses: Statuses | undefined;
      let getPeers: () => Promise<AgentPubKey[]> = async () => [];
      const weave = weaveClient;
      if (weave) {
        // The tool follows the Moss theme, and each change of it.
        applyHints(document.documentElement, weave.getUiHints());
        weave.onUiHintsChange((hints) => applyHints(document.documentElement, hints));
        inMoss = true;
        // Moss opens a prioritization from the pocket or from search as an asset view.
        if (weave.renderInfo.type === 'applet-view' && weave.renderInfo.view.type === 'asset') {
          view = { view: 'round', roundHash: encodeHashToBase64(weave.renderInfo.view.wal.hrl[1]) };
          assetView = true;
        }
        try {
          const roles = await weave.myAccountabilitiesPerGroup();
          amSteward = isSteward(roles);
          members = membersOf(roles);
        } catch (e) {
          console.warn('whatsnext: could not read the Moss roles', e);
          amSteward = false;
          members = 'some';
        }
        getPeers = () => weave.appletParticipants();
        // Moss reports who is online. Change signals go to those people only.
        weave.onPeerStatusUpdate((update) => (statuses = update));
      }
      // The windows of one person on one tool instance share a channel.
      const windows = dnaHash
        ? openWindowChannel<WhatsnextSignal>(`whatsnext:${encodeHashToBase64(dnaHash)}:${encodeHashToBase64(client.myPubKey)}`)
        : undefined;
      store = new WhatsnextStore(new WhatsnextClient(client), amSteward, getPeers, () => statuses, members, windows);
    } catch (e) {
      error = String(e);
    }
  });

  const inRound = $derived(view.view === 'round');

  // One sync loop at a time. An open round runs its own loop in RoundView.
  let stop: (() => void) | undefined;
  $effect(() => {
    if (!store) return;
    const current = store;
    const listLoop = !inRound;
    untrack(() => {
      stop?.();
      stop = listLoop ? current.start() : undefined;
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
      {#if !assetView}
        <sl-button size="small" onclick={showList}>Back to the list</sl-button>
      {/if}
      {#key view.roundHash}
        <RoundView roundHash={view.roundHash} onremoved={showList} />
      {/key}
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
