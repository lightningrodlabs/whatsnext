<script lang="ts">
  import type { ActionHashB64 } from '@holochain/client';
  import { cellLabel, cellMarker, cellText, cellTitle, meanColor } from '../results';
  import type { CellStats, Frame, Item, Versioned } from '../types';

  let {
    items,
    groups,
    cells,
    onopen,
  }: {
    /** Live items in ranked order. */
    items: Versioned<Item>[];
    /** Live frames by group label. */
    groups: { group: string; frames: Versioned<Frame>[] }[];
    cells: Record<ActionHashB64, Record<ActionHashB64, CellStats>>;
    onopen: (cell: { itemHash: ActionHashB64; frameHash: ActionHashB64 }) => void;
  } = $props();

  const frames = $derived(groups.flatMap((g) => g.frames));
</script>

<div class="scroll">
  <table>
    <thead>
      <tr>
        <td></td>
        {#each groups as g (g.group)}
          <th scope="colgroup" colspan={g.frames.length} class="group">{g.group}</th>
        {/each}
      </tr>
      <tr>
        <td></td>
        {#each frames as f (f.originalHash)}
          <th scope="col" title={f.entry.question}>{f.entry.name}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each items as item (item.originalHash)}
        <tr>
          <th scope="row">{item.entry.title}</th>
          {#each frames as f (f.originalHash)}
            {@const stats = cells[item.originalHash]?.[f.originalHash]}
            {#if stats}
              {@const color = meanColor(stats.mean)}
              <td>
                <button
                  type="button"
                  class="cell"
                  style={color ? `background: ${color.fill}; color: ${color.ink};` : ''}
                  title={cellTitle(stats)}
                  aria-label={cellLabel(item.entry.title, f.entry.name, stats)}
                  onclick={() => onopen({ itemHash: item.originalHash, frameHash: f.originalHash })}
                >
                  <span class="mean">{cellText(stats)}</span>
                  <span class="marker" aria-hidden="true">{cellMarker(stats)}</span>
                </button>
              </td>
            {:else}
              <td></td>
            {/if}
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
<p class="legend">
  Darker means a higher mean, from 1 to 5. • mixed views, •• split views, no mark aligned. Open a cell for each person's
  score and reason.
</p>

<style>
  .scroll {
    overflow-x: auto;
  }
  table {
    border-collapse: separate;
    border-spacing: 2px;
  }
  th {
    font-weight: 600;
    text-align: left;
    padding: 0.25rem 0.5rem;
  }
  thead th {
    text-align: center;
    font-size: 0.85rem;
  }
  th.group {
    color: var(--sl-color-neutral-600);
    font-weight: 400;
    border-bottom: 1px solid var(--sl-color-neutral-300);
  }
  td {
    padding: 0;
  }
  .cell {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    width: 100%;
    min-width: 4rem;
    height: 2.25rem;
    border: 1px solid rgba(11, 11, 11, 0.1);
    border-radius: 4px;
    background: var(--sl-color-neutral-0);
    color: var(--sl-color-neutral-600);
    font: inherit;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }
  .cell:focus-visible {
    outline: 2px solid var(--sl-color-primary-600);
    outline-offset: 1px;
  }
  .mean {
    font-weight: 600;
  }
  .marker {
    min-width: 1em;
    letter-spacing: -0.1em;
  }
  .legend {
    font-size: 0.8rem;
    color: var(--sl-color-neutral-600);
  }
</style>
