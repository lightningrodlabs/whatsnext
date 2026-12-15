<script lang="ts">
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import { grid, rank, visibleScores } from '../aggregate';
  import { framesByGroup } from '../panes';
  import { cellRows, myScoreCount, myScoreText, resultsVisible, shownScores, weightsFor, type WeightSource } from '../results';
  import type { AllocationRec, Frame, Item, ScoreRec, Stage, Versioned, Weights } from '../types';
  import ResultsGrid from './ResultsGrid.svelte';
  import CellDetail from './CellDetail.svelte';
  import RankedList from './RankedList.svelte';

  let {
    stage,
    items,
    frames,
    scores,
    allocations,
  }: {
    stage: Stage;
    items: Versioned<Item>[];
    frames: Versioned<Frame>[];
    scores: ScoreRec[];
    allocations: AllocationRec[];
  } = $props();

  const store = getStore();
  const me = store.myPubKeyB64;

  const liveItems = $derived(items.filter((i) => !i.entry.trashed));
  const groups = $derived(framesByGroup(frames));
  const liveFrames = $derived(groups.flatMap((g) => g.frames));
  const itemHashes = $derived(liveItems.map((i) => i.originalHash));
  const frameHashes = $derived(liveFrames.map((f) => f.originalHash));

  const shown = $derived(shownScores(scores, stage, me));
  const cells = $derived(grid(shown, itemHashes, frameHashes));

  // The weight source and the What-if slider values are local and never saved.
  let source: WeightSource = $state('group');
  let whatIf: Weights = $state({});
  const weights = $derived(weightsFor(source, allocations, me, frameHashes, whatIf));
  const ranking = $derived(rank(cells, itemHashes, weights));
  const rankedItems = $derived(
    ranking.map((r) => liveItems.find((i) => i.originalHash === r.itemHash)).filter((i) => i !== undefined),
  );

  function pickSource(next: WeightSource) {
    // What-if starts from the Group weights each time it is picked.
    if (next === 'whatif') whatIf = weightsFor('group', allocations, me, frameHashes, {});
    source = next;
  }

  function setWeight(frameHash: ActionHashB64, value: number) {
    whatIf = { ...whatIf, [frameHash]: value };
  }

  let opened: { itemHash: ActionHashB64; frameHash: ActionHashB64 } | null = $state(null);
  const openItem = $derived(opened && liveItems.find((i) => i.originalHash === opened!.itemHash));
  const openFrame = $derived(opened && liveFrames.find((f) => f.originalHash === opened!.frameHash));
  const openRows = $derived(
    opened
      ? cellRows(
          visibleScores(scores, stage, me).filter(
            (r) => r.itemHash === opened!.itemHash && r.frameHash === opened!.frameHash,
          ),
        )
      : [],
  );
</script>

{#if resultsVisible(stage)}
  <ResultsGrid items={rankedItems} {groups} {cells} onopen={(cell) => (opened = cell)} />
  <RankedList
    {ranking}
    items={liveItems}
    {groups}
    {weights}
    {source}
    onsource={pickSource}
    onweight={setWeight}
  />
  <CellDetail
    item={openItem ?? undefined}
    frame={openFrame ?? undefined}
    rows={openRows}
    onclose={() => (opened = null)}
  />
{:else}
  <p>{myScoreText(myScoreCount(scores, stage, me, itemHashes, frameHashes))}</p>
  <p class="waiting">Results appear after a steward reveals the scores.</p>
{/if}

<style>
  .waiting {
    color: var(--sl-color-neutral-600);
  }
</style>
