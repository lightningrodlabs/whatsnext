<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore, getWeave } from '../contexts';
  import PocketButton from './PocketButton.svelte';
  import { processView, tabsFor, TAB_NAMES } from '../process';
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
  const weave = getWeave();

  let stop: (() => void) | undefined;
  onMount(() => {
    stop = store.start(roundHash);
  });
  onDestroy(() => stop?.());

  const round = $derived(store.rounds.find((r) => r.originalHash === roundHash));
  const data = $derived(store.roundData(roundHash));
  const tabs = $derived(tabsFor(round?.entry.stage ?? 'collect'));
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
    {#if weave.addToPocket}
      <PocketButton onclick={() => weave.addToPocket?.(roundHash)} />
    {/if}
    <span class="grow"></span>
    {#if canEditRound(store.amSteward)}
      <sl-button size="small" onclick={() => (editing = true)}>Edit</sl-button>
    {/if}
  </header>
  {#if round.entry.description}<p class="description">{round.entry.description}</p>{/if}

  <ProcessBar {view} stage={round.entry.stage} frames={liveFrames} {onstage} />

  {#if error}
    <p class="error">{error}</p>
  {/if}

  {#if tabs.tabs.length === 1}
    <CollectPane {roundHash} round={round.entry} items={data.items} frames={data.frames} />
  {:else}
    <!-- Made again at each stage change, so the tab of the new stage opens. -->
    {#key round.entry.stage}
      <sl-tab-group>
        {#each tabs.tabs as tab (tab)}
          <sl-tab slot="nav" panel={tab} active={tab === tabs.active}>{TAB_NAMES[tab]}</sl-tab>
        {/each}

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
    {/key}
  {/if}
  {#if canEditRound(store.amSteward)}
    <RoundEdit {round} bind:open={editing} {onremoved} />
  {/if}
{:else}
  <p>Loading…</p>
{/if}

<style>
  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  /* The pocket button sits right after the title. Edit goes to the far side. */
  header .grow {
    flex: 1;
  }
  .description {
    color: var(--sl-color-neutral-700);
  }
  .error {
    color: var(--sl-color-danger-600);
  }
</style>
