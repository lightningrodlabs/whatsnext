<script lang="ts">
  import { untrack } from 'svelte';
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import { emptyRoundsText, roundProgress, roundSummary } from '../round-summary';

  let { onopen, onnew }: { onopen: (roundHash: ActionHashB64) => void; onnew: () => void } = $props();

  const store = getStore();

  // The list needs each round's items and scores. `store.rounds` is replaced on
  // every sync (a signal or the 15-second timer), so each sync of the list
  // fetches every round again.
  $effect(() => {
    const hashes = store.rounds.map((r) => r.originalHash);
    untrack(() => {
      for (const hash of hashes)
        store.syncRound(hash).catch((e) => console.warn('whatsnext: could not fetch a round', e));
    });
  });

  const rows = $derived(
    store.rounds.map((r) => {
      const p = roundProgress(r.entry, store.roundData(r.originalHash), store.myPubKeyB64, store.participants);
      return { hash: r.originalHash, title: r.entry.title, items: p.items, ...roundSummary(r.entry, p) };
    }),
  );
</script>

<header>
  <h2>Rounds</h2>
  {#if store.amSteward}
    <sl-button variant="primary" onclick={onnew}>New round</sl-button>
  {/if}
</header>

{#if rows.length === 0}
  <p class="empty">{emptyRoundsText(store.amSteward)}</p>
{:else}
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

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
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
    background: var(--sl-color-neutral-0);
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
  .empty {
    color: var(--sl-color-neutral-600);
  }
</style>
