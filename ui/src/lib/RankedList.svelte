<script lang="ts">
  import type { ActionHashB64 } from '@holochain/client';
  import { rankText, type WeightSource } from '../results';
  import type { Frame, Item, Versioned, Weights } from '../types';

  let {
    ranking,
    items,
    groups,
    weights,
    source,
    onsource,
    onweight,
  }: {
    ranking: { itemHash: ActionHashB64; score: number | null }[];
    items: Versioned<Item>[];
    /** Live frames by group label. */
    groups: { group: string; frames: Versioned<Frame>[] }[];
    weights: Weights;
    source: WeightSource;
    onsource: (source: WeightSource) => void;
    onweight: (frameHash: ActionHashB64, value: number) => void;
  } = $props();

  const itemTitle = (hash: ActionHashB64) => items.find((i) => i.originalHash === hash)?.entry.title ?? '';
  const editable = $derived(source === 'whatif');
</script>

<section class="ranked">
  <div class="list">
    <h3>Ranked</h3>
    <ol>
      {#each ranking as r (r.itemHash)}
        <li>
          <span class="title">{itemTitle(r.itemHash)}</span>
          <span class="score" class:none={r.score === null}>{rankText(r.score)}</span>
        </li>
      {/each}
    </ol>
  </div>

  <div class="weights">
    <sl-radio-group
      label="Weights"
      value={source}
      onsl-change={(e: Event) => onsource((e.target as HTMLInputElement).value as WeightSource)}
    >
      <sl-radio-button size="small" value="group">Group</sl-radio-button>
      <sl-radio-button size="small" value="mine">Mine</sl-radio-button>
      <sl-radio-button size="small" value="whatif">What-if</sl-radio-button>
    </sl-radio-group>
    {#if editable}
      <p class="hint">Move the sliders to try other weights. They are not saved.</p>
    {/if}
    {#each groups as g (g.group)}
      <fieldset>
        {#if g.group}<legend>{g.group}</legend>{/if}
        {#each g.frames as f (f.originalHash)}
          <sl-range
            label={f.entry.name}
            min="0"
            max="100"
            step="1"
            value={weights[f.originalHash] ?? 0}
            disabled={!editable}
            tooltipFormatter={(v: number) => String(Math.round(v))}
            onsl-input={(e: Event) => onweight(f.originalHash, Number((e.target as HTMLInputElement).value))}
          ></sl-range>
        {/each}
      </fieldset>
    {/each}
  </div>
</section>

<style>
  .ranked {
    display: flex;
    flex-wrap: wrap;
    gap: 1.5rem;
    margin-top: 1.5rem;
  }
  .list {
    flex: 2 1 18rem;
  }
  .weights {
    flex: 1 1 14rem;
  }
  h3 {
    font-size: 1rem;
    margin-top: 0;
  }
  ol {
    margin: 0;
    padding-left: 1.5rem;
  }
  li {
    padding: 0.3rem 0;
    border-bottom: 1px solid var(--sl-color-neutral-200);
  }
  li > * {
    vertical-align: baseline;
  }
  .title {
    display: inline-block;
    min-width: 60%;
  }
  .score {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .score.none {
    font-weight: 400;
    color: var(--sl-color-neutral-500);
  }
  fieldset {
    border: none;
    padding: 0;
    margin: 0.75rem 0 0;
  }
  legend {
    font-size: 0.85rem;
    color: var(--sl-color-neutral-600);
    padding: 0;
  }
  sl-range {
    margin-top: 0.5rem;
  }
  .hint {
    font-size: 0.8rem;
    color: var(--sl-color-neutral-600);
  }
</style>
