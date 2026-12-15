<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import { processView } from '../process';
  import { canEditRound, ROUND_REMOVED_TEXT } from '../round-edit';
  import { roundProgress } from '../round-summary';
  import type { Stage } from '../types';
  import ProcessBar from './ProcessBar.svelte';
  import CollectPane from './CollectPane.svelte';
  import ScorePane from './ScorePane.svelte';
  import ResultsPane from './ResultsPane.svelte';
  import RoundEdit from './RoundEdit.svelte';

  let { roundHash, onremoved }: { roundHash: ActionHashB64; onremoved: () => void } = $props();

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
  let editing = $state(false);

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

{#if round?.entry.trashed}
  <p class="description">{ROUND_REMOVED_TEXT}</p>
{:else if round && view}
  <header>
    <h2>{round.entry.title}</h2>
    {#if canEditRound(store.amSteward)}
      <sl-button size="small" onclick={() => (editing = true)}>Edit round</sl-button>
    {/if}
  </header>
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
  {#if canEditRound(store.amSteward)}
    <RoundEdit {round} bind:open={editing} {onremoved} />
  {/if}
{:else}
  <p>Loading the round…</p>
{/if}

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
  .description {
    color: var(--sl-color-neutral-700);
  }
  .error {
    color: var(--sl-color-danger-600);
  }
</style>
