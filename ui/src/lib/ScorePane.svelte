<script lang="ts">
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import { passForStage, visibleScores } from '../aggregate';
  import {
    frameCountText,
    myFrameCounts,
    reasonShown,
    reasonState,
    reasonTooLongText,
    rescoreHint,
    scoreRows,
    type ScoreRow,
  } from '../panes';
  import { serialByKey } from '../serial';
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

  // Unsaved input, kept in local state: a store sync never touches it.
  // A reason draft is keyed by frame and item only, so it also survives a stage change.
  // It ends when it is saved with a value, or when the person leaves the round.
  let reasonDrafts: Record<string, string> = $state({});
  // A picked value not yet saved (a save failed, or the reason is too long). Keyed by pass, frame and item.
  let valueDrafts: Record<string, number> = $state({});
  let error: string | undefined = $state();

  const reasonKeyOf = (frameHash: ActionHashB64 | undefined, itemHash: ActionHashB64) => `${frameHash}|${itemHash}`;
  const valueKeyOf = (forPass: 1 | 2 | null, frameHash: ActionHashB64 | undefined, itemHash: ActionHashB64) =>
    `${forPass}|${frameHash}|${itemHash}`;
  const reasonKey = (row: ScoreRow) => reasonKeyOf(picked, row.itemHash);
  const valueKey = (row: ScoreRow) => valueKeyOf(pass, picked, row.itemHash);
  const savedOf = (row: ScoreRow) => (row.value === null ? null : row);
  const reasonOf = (row: ScoreRow) => reasonShown(savedOf(row), reasonDrafts[reasonKey(row)] ?? null);
  const valueOf = (row: ScoreRow) => valueDrafts[valueKey(row)] ?? row.value;

  // One write per row at a time. A blur save and a value click on the same row come
  // together when the reason field has focus. The second one waits for the first.
  const inRow = serialByKey();

  function save(row: ScoreRow) {
    const frameHash = picked;
    const forPass = pass;
    if (forPass === null || !frameHash) return;
    void inRow(reasonKeyOf(frameHash, row.itemHash), () => saveRow(frameHash, row.itemHash, forPass));
  }

  async function saveRow(frameHash: ActionHashB64, itemHash: ActionHashB64, forPass: 1 | 2) {
    // Read at the row's turn: a save that ran before this one changed what is saved.
    if (passForStage(stage) !== forPass) return;
    const row = scoreRows(scores, stage, me, frameHash, [itemHash])[0];
    const rk = reasonKeyOf(frameHash, itemHash);
    const vk = valueKeyOf(forPass, frameHash, itemHash);
    const value = valueDrafts[vk] ?? row.value;
    const reason = reasonShown(savedOf(row), reasonDrafts[rk] ?? null);
    if (value === null) return;
    if (value === row.value && reason === row.reason) return;
    if (reasonState(reason).tooLong) return;
    error = undefined;
    try {
      await store.setScore(roundHash, itemHash, frameHash, value, reason, forPass);
      if (reasonDrafts[rk] === reason) delete reasonDrafts[rk];
      if (valueDrafts[vk] === value) delete valueDrafts[vk];
    } catch (e) {
      error = String(e);
    }
  }

  function pickValue(row: ScoreRow, e: Event) {
    valueDrafts[valueKey(row)] = Number((e.target as HTMLInputElement).value);
    save(row);
  }

  function editReason(row: ScoreRow, e: Event) {
    reasonDrafts[reasonKey(row)] = (e.target as HTMLTextAreaElement).value;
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
      {@const value = valueOf(row)}
      {@const reason = reasonOf(row)}
      {@const length = reasonState(reason)}
      <li>
        <span class="item">{itemTitle(row.itemHash)}</span>
        <sl-radio-group
          label="Score for {itemTitle(row.itemHash)}"
          value={value === null ? '' : String(value)}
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
          value={reason}
          disabled={pass === null}
          onsl-input={(e: Event) => editReason(row, e)}
          onsl-blur={() => save(row)}
        ></sl-textarea>
        {#if length.tooLong}
          <span class="too-long">{reasonTooLongText(length.bytes)}</span>
        {/if}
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
  .hint,
  .too-long {
    grid-column: 1 / -1;
  }
  .too-long {
    font-size: 0.8rem;
    color: var(--sl-color-danger-600);
  }
  .closed {
    color: var(--sl-color-warning-700);
  }
  .error {
    color: var(--sl-color-danger-600);
  }
</style>
