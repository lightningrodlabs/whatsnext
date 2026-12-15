<script lang="ts">
  import { decodeHashFromBase64 } from '@holochain/client';
  import type { CellRow } from '../results';
  import type { Frame, Item, Versioned } from '../types';
  import AgentAvatar from './AgentAvatar.svelte';
  import AgentName from './AgentName.svelte';

  let {
    item,
    frame,
    rows,
    onclose,
  }: {
    /** The open cell's item and frame. The dialog is open while both are set. */
    item: Versioned<Item> | undefined;
    frame: Versioned<Frame> | undefined;
    rows: CellRow[];
    onclose: () => void;
  } = $props();
</script>

<sl-dialog
  label={item?.entry.title ?? ''}
  open={!!item && !!frame}
  onsl-after-hide={(e: Event) => {
    if (e.target === e.currentTarget) onclose();
  }}
>
  {#if item && frame}
    <p class="question">{frame.entry.name}: {frame.entry.question}</p>
    {#if rows.length === 0}
      <p>No scores yet.</p>
    {:else}
      <ul>
        {#each rows as row (row.author)}
          <li>
            <span class="person">
              <AgentAvatar agent={decodeHashFromBase64(row.author)} />
              <AgentName agent={row.author} />
            </span>
            <span class="value">{row.value}</span>
            {#if row.change}<span class="change">{row.change}</span>{/if}
            <span class="reason">{row.reason}</span>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</sl-dialog>

<style>
  .question {
    margin-top: 0;
    color: var(--sl-color-neutral-700);
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  li {
    display: grid;
    grid-template-columns: auto 1.5rem auto 1fr;
    gap: 0.5rem;
    align-items: center;
    padding: 0.4rem 0;
    border-bottom: 1px solid var(--sl-color-neutral-200);
  }
  .person {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.9rem;
  }
  .value {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .change {
    font-size: 0.85rem;
    color: var(--sl-color-neutral-600);
    white-space: nowrap;
  }
  .reason {
    grid-column: 4;
    white-space: pre-wrap;
  }
</style>
