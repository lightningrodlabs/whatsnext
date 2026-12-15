<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import { processView } from '../process';
  import { roundProgress } from '../round-summary';
  import type { Stage } from '../types';
  import ProcessBar from './ProcessBar.svelte';
  import CollectPane from './CollectPane.svelte';
  import ScorePane from './ScorePane.svelte';
  import ResultsPane from './ResultsPane.svelte';

  let { roundHash }: { roundHash: ActionHashB64 } = $props();

  const store = getStore();

  let stop: (() => void) | undefined;
  onMount(() => {
    stop = store.start(roundHash);
  });
  onDestroy(() => stop?.());

  const round = $derived(store.rounds.find((r) => r.originalHash === roundHash));
  const data = $derived(store.roundData(roundHash));
  const view = $derived(
    round
      ? processView(
          round.entry,
          roundProgress(round.entry, data, store.myPubKeyB64, store.participants),
          store.amSteward,
        )
      : undefined,
  );
  const liveFrames = $derived(data.frames.filter((f) => !f.entry.trashed));

  let error: string | undefined = $state();

  async function onstage(stage: Stage) {
    if (!round) return;
    error = undefined;
    try {
      await store.updateRound(round, { stage });
    } catch (e) {
      error = String(e);
    }
  }
</script>

{#if round && view}
  <h2>{round.entry.title}</h2>
  {#if round.entry.description}<p class="description">{round.entry.description}</p>{/if}

  <ProcessBar {view} stage={round.entry.stage} frames={liveFrames} {onstage} />

  {#if error}
    <p class="error">{error}</p>
  {/if}

  <sl-tab-group>
    <sl-tab slot="nav" panel="items">Items</sl-tab>
    <sl-tab slot="nav" panel="score">Score</sl-tab>
    <sl-tab slot="nav" panel="results">Results</sl-tab>

    <sl-tab-panel name="items">
      <CollectPane {roundHash} round={round.entry} items={data.items} frames={data.frames} />
    </sl-tab-panel>
    <sl-tab-panel name="score">
      <ScorePane
        {roundHash}
        stage={round.entry.stage}
        items={data.items}
        frames={data.frames}
        scores={data.scores}
        allocations={data.allocations}
      />
    </sl-tab-panel>
    <sl-tab-panel name="results">
      <ResultsPane
        stage={round.entry.stage}
        items={data.items}
        frames={data.frames}
        scores={data.scores}
        allocations={data.allocations}
      />
    </sl-tab-panel>
  </sl-tab-group>
{:else}
  <p>Loading the round…</p>
{/if}

<style>
  .description {
    color: var(--sl-color-neutral-700);
  }
  .error {
    color: var(--sl-color-danger-600);
  }
</style>
