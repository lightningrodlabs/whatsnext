<script lang="ts">
  import { onMount, setContext } from 'svelte';
  import { AppWebsocket, type AppClient } from '@holochain/client';
  import { WeaveClient, initializeHotReload, isWeaveContext } from '@theweave/api';
  import { clientContext, weaveContext } from './contexts';
  import { connectClient } from './connect';
  import { appletServices } from './we';
  import './shoelace';

  let client: AppClient | undefined = $state();
  let error: string | undefined = $state();
  let weaveClient: WeaveClient | undefined;

  setContext(clientContext, { get client() { return client; } });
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
    } catch (e) {
      error = String(e);
    }
  });
</script>

{#if error}
  <p class="error">{error}</p>
{:else if client}
  <main>WhatsNext</main>
{:else}
  <p>Connecting…</p>
{/if}
