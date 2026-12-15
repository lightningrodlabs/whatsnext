<script lang="ts">
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import { passForStage } from '../aggregate';
  import { myAllocation, pointsFromSliders, shareColor, slidersFromPoints, SLIDER_MAX } from '../panes';
  import type { AllocationRec, Frame, Stage, Versioned } from '../types';

  let {
    roundHash,
    stage,
    frames,
    allocations,
  }: { roundHash: ActionHashB64; stage: Stage; frames: Versioned<Frame>[]; allocations: AllocationRec[] } = $props();

  const store = getStore();

  const frameHashes = $derived(frames.map((f) => f.originalHash));
  const editable = $derived(passForStage(stage) !== null);
  const saved = $derived(myAllocation(allocations, store.myPubKeyB64, frameHashes));

  // The person's unsaved slider positions. null shows the saved allocation.
  let draft: Record<ActionHashB64, number> | null = $state(null);
  const sliders = $derived(draft ?? slidersFromPoints(saved, frameHashes));
  // The share of each frame, in percent. It is what Save stores.
  const points = $derived(pointsFromSliders(sliders, frameHashes));
  const rated = $derived(frameHashes.some((f) => points[f] > 0));

  let busy = $state(false);
  let error: string | undefined = $state();

  function edit(frameHash: ActionHashB64, e: Event) {
    draft = { ...sliders, [frameHash]: Number((e.target as HTMLInputElement).value) };
  }

  async function save() {
    if (!rated || draft === null || busy) return;
    busy = true;
    error = undefined;
    try {
      await store.setAllocation(roundHash, points);
      draft = null;
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }
</script>

<section class="card">
  <h3>How much does each frame matter to you?</h3>
  <p class="hint">
    Move a slider up for a frame that matters more. Only the difference between the sliders counts: a frame at 10
    weighs twice as much as a frame at 5. The percent is the share of each frame in your ranked list.
  </p>
  <!-- The whole, split by frame. It moves with the sliders. -->
  <div class="bar" aria-hidden="true">
    {#each frames as f, i (f.originalHash)}
      {#if points[f.originalHash] > 0}
        <span style:width="{points[f.originalHash]}%" style:background={shareColor(i, frames.length)} title="{f.entry.name}: {points[f.originalHash]}%"></span>
      {/if}
    {/each}
  </div>
  <div class="fields">
    {#each frames as f, i (f.originalHash)}
      <span class="name"><i style:background={shareColor(i, frames.length)}></i>{f.entry.name}</span>
      <sl-range
        min="0"
        max={SLIDER_MAX}
        step="1"
        aria-label={f.entry.name}
        value={sliders[f.originalHash] ?? 0}
        disabled={!editable}
        onsl-input={(e: Event) => edit(f.originalHash, e)}
      ></sl-range>
      <span class="share">{points[f.originalHash] ?? 0}%</span>
    {/each}
  </div>
  <div class="footer">
    <span>{rated ? (draft === null ? 'Saved.' : 'Not saved yet.') : 'Move a slider to rate the frames.'}</span>
    {#if editable}
      <sl-button size="small" variant="primary" disabled={!rated || draft === null || busy} loading={busy} onclick={save}>Save</sl-button>
    {/if}
  </div>
  {#if error}
    <p class="error">{error}</p>
  {/if}
</section>

<style>
  section {
    padding: 0.75rem 1rem;
    margin-bottom: 1rem;
    border: 1px solid var(--sl-color-neutral-200);
    border-radius: var(--sl-border-radius-medium);
  }
  h3 {
    font-size: 0.95rem;
    margin: 0 0 0.5rem;
  }
  .fields {
    display: grid;
    grid-template-columns: max-content minmax(8rem, 20rem) 3rem;
    gap: 0.4rem 1rem;
    align-items: center;
  }
  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.5rem;
  }
  .hint {
    margin: 0 0 0.75rem;
    color: var(--sl-color-neutral-700);
    font-size: 0.9rem;
  }
  .bar {
    display: flex;
    height: 1.25rem;
    margin-bottom: 0.75rem;
    border-radius: var(--sl-border-radius-medium);
    overflow: hidden;
    background: var(--sl-color-neutral-200);
  }
  .bar span {
    transition: width 0.15s;
  }
  .name i {
    display: inline-block;
    width: 0.75rem;
    height: 0.75rem;
    margin-right: 0.4rem;
    border-radius: 2px;
  }
  .share {
    text-align: right;
    color: var(--sl-color-neutral-700);
  }
  .error {
    color: var(--sl-color-danger-600);
  }
</style>
