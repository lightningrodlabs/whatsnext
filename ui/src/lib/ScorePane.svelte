<script lang="ts">
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import { passForStage, visibleScores } from '../aggregate';
  import { frameCountText, myFrameCounts, rescoreHint, scoreRows, type ScoreRow } from '../panes';
  import type { AllocationRec, Frame, Item, ScoreRec, Stage, Versioned } from '../types';
  import AllocatePane from './AllocatePane.svelte';

  let {
    roundHash,
    stage,
    items,
    frames,
    scores,
    allocations,
  }: {
    roundHash: ActionHashB64;
    stage: Stage;
    items: Versioned<Item>[];
    frames: Versioned<Frame>[];
    scores: ScoreRec[];
    allocations: AllocationRec[];
  } = $props();

  const store = getStore();
  const me = store.myPubKeyB64;
  const VALUES = [1, 2, 3, 4, 5];

  const liveItems = $derived(items.filter((i) => !i.entry.trashed));
  const liveFrames = $derived(frames.filter((f) => !f.entry.trashed));
  const itemHashes = $derived(liveItems.map((i) => i.originalHash));
  const frameHashes = $derived(liveFrames.map((f) => f.originalHash));
  const pass = $derived(passForStage(stage));

  const counts = $derived(
    myFrameCounts(
      visibleScores(scores, stage, me).filter((r) => r.author === me),
      itemHashes,
      frameHashes,
      pass,
    ),
  );

  let picked: ActionHashB64 | undefined = $state();
  const frame = $derived(liveFrames.find((f) => f.originalHash === picked));
  const rows = $derived(frame ? scoreRows(scores, stage, me, frame.originalHash, itemHashes) : []);
  const itemTitle = (hash: ActionHashB64) => liveItems.find((i) => i.originalHash === hash)?.entry.title ?? '';

  // What the person entered and has not yet seen come back from a sync. Keyed by pass, frame and item.
  let drafts: Record<string, { value: number | null; reason: string }> = $state({});
  let error: string | undefined = $state();

  const key = (row: ScoreRow) => `${pass}|${picked}|${row.itemHash}`;
  const shown = (row: ScoreRow) => drafts[key(row)] ?? { value: row.value, reason: row.reason };

  async function save(row: ScoreRow) {
    const k = key(row);
    const draft = drafts[k];
    const frameHash = picked;
    if (!draft || draft.value === null || pass === null || !frameHash) return;
    if (draft.value === row.value && draft.reason === row.reason) return;
    const sent = { value: draft.value, reason: draft.reason };
    error = undefined;
    try {
      await store.setScore(roundHash, row.itemHash, frameHash, sent.value, sent.reason, pass);
      const now = drafts[k];
      if (now && now.value === sent.value && now.reason === sent.reason) delete drafts[k];
    } catch (e) {
      error = String(e);
    }
  }

  function pickValue(row: ScoreRow, e: Event) {
    const value = Number((e.target as HTMLInputElement).value);
    drafts[key(row)] = { value, reason: shown(row).reason };
    void save(row);
  }

  function editReason(row: ScoreRow, e: Event) {
    drafts[key(row)] = { value: shown(row).value, reason: (e.target as HTMLTextAreaElement).value };
  }
</script>

<nav class="picker" aria-label="Frames">
  {#each liveFrames as f (f.originalHash)}
    <button type="button" class:picked={f.originalHash === picked} onclick={() => (picked = f.originalHash)}>
      <span class="name">{f.entry.name}</span>
      {#if counts[f.originalHash]}
        <span class="count">{frameCountText(counts[f.originalHash])}</span>
      {/if}
    </button>
  {/each}
</nav>

<AllocatePane {roundHash} {stage} frames={liveFrames} {allocations} />

{#if pass === null}
  <p class="closed">Scoring is closed in this stage</p>
{/if}

{#if error}
  <p class="error">{error}</p>
{/if}

{#if frame}
  <h3>{frame.entry.question}</h3>
  <ul class="rows">
    {#each rows as row (row.itemHash)}
      {@const s = shown(row)}
      <li>
        <span class="item">{itemTitle(row.itemHash)}</span>
        <sl-radio-group
          label="Score for {itemTitle(row.itemHash)}"
          value={s.value === null ? '' : String(s.value)}
          onsl-change={(e: Event) => pickValue(row, e)}
        >
          {#each VALUES as v (v)}
            <sl-radio-button size="small" value={String(v)} disabled={pass === null}>{v}</sl-radio-button>
          {/each}
        </sl-radio-group>
        <sl-textarea
          rows="1"
          resize="auto"
          placeholder="Reason"
          value={s.reason}
          disabled={pass === null}
          onsl-input={(e: Event) => editReason(row, e)}
          onsl-blur={() => save(row)}
        ></sl-textarea>
        {#if stage === 'rescore'}
          <span class="hint">{rescoreHint(row)}</span>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  .picker {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }
  .picker button {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 0.4rem 0.75rem;
    border: 1px solid var(--sl-color-neutral-300);
    border-radius: var(--sl-border-radius-medium);
    background: var(--sl-color-neutral-0);
    font: inherit;
    cursor: pointer;
  }
  .picker button.picked {
    border-color: var(--sl-color-primary-600);
    background: var(--sl-color-primary-50);
  }
  .name {
    font-weight: 600;
  }
  .count,
  .hint {
    font-size: 0.8rem;
    color: var(--sl-color-neutral-600);
  }
  h3 {
    font-size: 1rem;
  }
  .rows {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .rows li {
    display: grid;
    grid-template-columns: 1fr auto 2fr;
    gap: 0.25rem 0.75rem;
    align-items: center;
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--sl-color-neutral-200);
  }
  .rows li sl-radio-group::part(form-control-label) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
  .hint {
    grid-column: 1 / -1;
  }
  .closed {
    color: var(--sl-color-warning-700);
  }
  .error {
    color: var(--sl-color-danger-600);
  }
</style>
