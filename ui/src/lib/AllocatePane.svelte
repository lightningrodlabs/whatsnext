<script lang="ts">
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import { passForStage } from '../aggregate';
  import { allocationState, myAllocation } from '../panes';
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

  // The person's unsaved points. null shows the saved allocation.
  let draft: Record<ActionHashB64, number> | null = $state(null);
  const points = $derived(draft ?? saved);
  const alloc = $derived(allocationState(points, frameHashes));

  let busy = $state(false);
  let error: string | undefined = $state();

  function edit(frameHash: ActionHashB64, e: Event) {
    draft = { ...points, [frameHash]: Number((e.target as HTMLInputElement).value) };
  }

  async function save() {
    if (!alloc.canSave || busy) return;
    busy = true;
    error = undefined;
    try {
      const sent: Record<ActionHashB64, number> = {};
      for (const f of frameHashes) sent[f] = points[f] ?? 0;
      await store.setAllocation(roundHash, sent);
      draft = null;
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }
</script>

<section>
  <h3>Split 100 points over the frames</h3>
  <div class="fields">
    {#each frames as f (f.originalHash)}
      <sl-input
        type="number"
        size="small"
        min="0"
        max="100"
        step="1"
        label={f.entry.name}
        value={String(points[f.originalHash] ?? 0)}
        disabled={!editable}
        onsl-input={(e: Event) => edit(f.originalHash, e)}
      ></sl-input>
    {/each}
  </div>
  <div class="footer">
    <span class:over={alloc.remaining < 0}>{alloc.remaining} of 100 points left</span>
    {#if editable}
      <sl-button size="small" variant="primary" disabled={!alloc.canSave || busy} loading={busy} onclick={save}>Save</sl-button>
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
    grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
    gap: 0.5rem;
  }
  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.5rem;
  }
  .over {
    color: var(--sl-color-danger-600);
    font-weight: 600;
  }
  .error {
    color: var(--sl-color-danger-600);
  }
</style>
