<script lang="ts">
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import About from './About.svelte';
  import { INTRO, INTRO_SUMMARY, emptyRoundsText, listedRounds, roundProgress, roundSummary } from '../round-summary';

  let { onopen, onnew }: { onopen: (roundHash: ActionHashB64) => void; onnew: () => void } = $props();

  const store = getStore();
  let about = $state(false);

  // The store's sync loop fetches the items and scores of each listed round.
  const rows = $derived(
    listedRounds(store.rounds).map((r) => {
      const p = roundProgress(r.entry, store.roundData(r.originalHash), store.myPubKeyB64, store.participants);
      return { hash: r.originalHash, title: r.entry.title, items: p.items, ...roundSummary(r.entry, p) };
    }),
  );
</script>

<header>
  <h2>Prioritizations</h2>
  <span class="grow"></span>
  <sl-button variant="text" onclick={() => (about = true)}>About</sl-button>
  {#if store.amSteward && rows.length > 0}
    <sl-button variant="primary" onclick={onnew}>New prioritization</sl-button>
  {/if}
</header>

<!-- The introduction: open while the list is empty, one line with an animated expand after that. -->
<sl-details class="intro" summary={rows.length === 0 ? INTRO.title : INTRO_SUMMARY} open={rows.length === 0}>
  <p>{INTRO.lead}</p>
  <ol>
    {#each INTRO.steps as step (step.name)}
      <li><strong>{step.name}.</strong> {step.text}</li>
    {/each}
  </ol>
  <p><sl-button variant="text" class="why" onclick={() => (about = true)}>Why does it work this way?</sl-button></p>
  {#if rows.length === 0}
    <p class="next">{emptyRoundsText(store.amSteward)}</p>
    {#if store.amSteward}
      <sl-button variant="primary" size="large" onclick={onnew}>Start the first prioritization</sl-button>
    {/if}
  {/if}
</sl-details>

{#if rows.length > 0}
  <ul>
    {#each rows as row (row.hash)}
      <li>
        <button type="button" onclick={() => onopen(row.hash)}>
          <span class="title">{row.title}</span>
          <span class="meta">{row.items} items</span>
          <span class="process">{row.step} · {row.completion}</span>
        </button>
      </li>
    {/each}
  </ul>
{/if}

<About bind:open={about} />

<style>
  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .grow {
    flex: 1;
  }
  .why::part(base) {
    padding: 0;
  }
  .why::part(label) {
    padding: 0;
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  li button {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.25rem 1rem;
    padding: 0.75rem 1rem;
    border: 1px solid var(--sl-color-neutral-300);
    border-radius: var(--sl-border-radius-medium);
    background: var(--sl-panel-background-color, var(--sl-color-neutral-0));
    box-shadow: var(--sl-shadow-x-small);
    text-align: left;
    font: inherit;
    cursor: pointer;
  }
  li button:hover {
    border-color: var(--sl-color-primary-500);
  }
  .title {
    font-weight: 600;
  }
  .meta {
    color: var(--sl-color-neutral-600);
  }
  .process {
    grid-column: 1 / -1;
    color: var(--sl-color-neutral-700);
    font-size: 0.9rem;
  }
  .intro {
    max-width: 44rem;
    margin: 0 0 1rem;
  }
  .intro::part(summary) {
    font-weight: 600;
  }
  .intro p:first-child {
    margin-top: 0;
  }
  .intro ol {
    padding-left: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .next {
    font-weight: 600;
  }
</style>
