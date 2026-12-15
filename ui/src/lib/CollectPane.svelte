<script lang="ts">
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import { canAddFrame, canAddItem, canEdit, collectHint, FRAME_HEADING_HINT, frameReady, framesByGroup, itemReady } from '../panes';
  import HeadingPicker from './HeadingPicker.svelte';
  import type { Frame, Item, Round, Versioned } from '../types';

  let {
    roundHash,
    round,
    items,
    frames,
  }: { roundHash: ActionHashB64; round: Round; items: Versioned<Item>[]; frames: Versioned<Frame>[] } = $props();

  const store = getStore();

  const liveItems = $derived(items.filter((i) => !i.entry.trashed));
  const groups = $derived(framesByGroup(frames));
  const addItem = $derived(canAddItem(round, store.amSteward));
  const addFrame = $derived(canAddFrame(round, store.amSteward));
  const editable = $derived(canEdit(store.amSteward));

  // Form fields are local copies. The store's state is replaced on sync and never changed here.
  let newItem = $state({ title: '', description: '' });
  let newFrame = $state({ group: '', name: '', question: '' });

  type Editing =
    | { kind: 'item'; v: Versioned<Item>; title: string; description: string }
    | { kind: 'frame'; v: Versioned<Frame>; group: string; name: string; question: string };
  let editing: Editing | undefined = $state();
  let trashing: { kind: 'item'; v: Versioned<Item> } | { kind: 'frame'; v: Versioned<Frame> } | undefined = $state();

  let busy = $state(false);
  let error: string | undefined = $state();

  const text = (e: Event) => (e.target as HTMLInputElement).value;

  async function run(write: () => Promise<void>): Promise<boolean> {
    if (busy) return false;
    busy = true;
    error = undefined;
    try {
      await write();
      return true;
    } catch (e) {
      error = String(e);
      return false;
    } finally {
      busy = false;
    }
  }

  async function submitItem() {
    if (!itemReady(newItem.title)) return;
    const { title, description } = newItem;
    if (await run(() => store.addItem(roundHash, title.trim(), description.trim())))
      newItem = { title: '', description: '' };
  }

  async function submitFrame() {
    if (!frameReady(newFrame)) return;
    const frame = { group: newFrame.group.trim(), name: newFrame.name.trim(), question: newFrame.question.trim() };
    if (await run(() => store.addFrame(roundHash, frame))) newFrame = { group: '', name: '', question: '' };
  }

  async function saveEdit() {
    const e = editing;
    if (!e) return;
    let ok: boolean;
    if (e.kind === 'item') {
      if (!itemReady(e.title)) return;
      ok = await run(() => store.updateItem(e.v, { title: e.title.trim(), description: e.description.trim() }));
    } else {
      if (!frameReady(e)) return;
      ok = await run(() =>
        store.updateFrame(e.v, { group: e.group.trim(), name: e.name.trim(), question: e.question.trim() }),
      );
    }
    if (ok) editing = undefined;
  }

  async function confirmTrash() {
    const t = trashing;
    if (!t) return;
    trashing = undefined;
    if (t.kind === 'item') await run(() => store.updateItem(t.v, { trashed: true }));
    else await run(() => store.updateFrame(t.v, { trashed: true }));
  }
</script>

{#if error}
  <p class="error">{error}</p>
{/if}

<section class="card">
  <h3>Items</h3>
  <p class="hint">{collectHint('item', round, store.amSteward, store.members)}</p>
  {#if liveItems.length === 0}
    <p class="empty">No items yet.</p>
  {/if}
  <ul>
    {#each liveItems as item (item.originalHash)}
      <li>
        {#if editing?.kind === 'item' && editing.v.originalHash === item.originalHash}
          {@const e = editing}
          <div class="form">
            <sl-input placeholder="Title" value={e.title} onsl-input={(ev: Event) => (e.title = text(ev))}></sl-input>
            <sl-input placeholder="Description" value={e.description} onsl-input={(ev: Event) => (e.description = text(ev))}></sl-input>
            <sl-button size="small" variant="primary" disabled={!itemReady(e.title) || busy} onclick={saveEdit}>Save</sl-button>
            <sl-button size="small" onclick={() => (editing = undefined)}>Cancel</sl-button>
          </div>
        {:else}
          <span class="title">{item.entry.title}</span>
          <span class="detail">{item.entry.description}</span>
          {#if editable}
            <span class="tools">
              <sl-icon-button
                name="pencil"
                label="Edit item"
                onclick={() => (editing = { kind: 'item', v: item, title: item.entry.title, description: item.entry.description })}
              ></sl-icon-button>
              <sl-icon-button name="trash" label="Trash item" onclick={() => (trashing = { kind: 'item', v: item })}></sl-icon-button>
            </span>
          {/if}
        {/if}
      </li>
    {/each}
  </ul>
  {#if addItem}
    <div class="form">
      <sl-input placeholder="Title" value={newItem.title} onsl-input={(e: Event) => (newItem.title = text(e))}></sl-input>
      <sl-input placeholder="Description" value={newItem.description} onsl-input={(e: Event) => (newItem.description = text(e))}></sl-input>
      <sl-button size="small" disabled={!itemReady(newItem.title) || busy} onclick={submitItem}>Add item</sl-button>
    </div>
  {/if}
</section>

<section class="card">
  <h3>Frames</h3>
  <p class="hint">{collectHint('frame', round, store.amSteward, store.members)}</p>
  {#if groups.length === 0}
    <p class="empty">No frames yet.</p>
  {/if}
  {#each groups as g (g.group)}
    {#if g.group}<h4>{g.group}</h4>{/if}
    <ul>
      {#each g.frames as frame (frame.originalHash)}
        <li>
          {#if editing?.kind === 'frame' && editing.v.originalHash === frame.originalHash}
            {@const e = editing}
            <div class="form frame">
              <HeadingPicker bind:value={e.group} options={groups.map((g) => g.group)} />
              <sl-input placeholder="Name" value={e.name} onsl-input={(ev: Event) => (e.name = text(ev))}></sl-input>
              <sl-input placeholder="Question" value={e.question} onsl-input={(ev: Event) => (e.question = text(ev))}></sl-input>
              <sl-button size="small" variant="primary" disabled={!frameReady(e) || busy} onclick={saveEdit}>Save</sl-button>
              <sl-button size="small" onclick={() => (editing = undefined)}>Cancel</sl-button>
            </div>
          {:else}
            <span class="title">{frame.entry.name}</span>
            <span class="detail">{frame.entry.question}</span>
            {#if editable}
              <span class="tools">
                <sl-icon-button
                  name="pencil"
                  label="Edit frame"
                  onclick={() =>
                    (editing = {
                      kind: 'frame',
                      v: frame,
                      group: frame.entry.group,
                      name: frame.entry.name,
                      question: frame.entry.question,
                    })}
                ></sl-icon-button>
                <sl-icon-button name="trash" label="Trash frame" onclick={() => (trashing = { kind: 'frame', v: frame })}></sl-icon-button>
              </span>
            {/if}
          {/if}
        </li>
      {/each}
    </ul>
  {/each}
  {#if addFrame}
    <p class="hint">{FRAME_HEADING_HINT}</p>
    <div class="form frame">
      <HeadingPicker bind:value={newFrame.group} options={groups.map((g) => g.group)} />
      <sl-input placeholder="Name" value={newFrame.name} onsl-input={(e: Event) => (newFrame.name = text(e))}></sl-input>
      <sl-input placeholder="Question" value={newFrame.question} onsl-input={(e: Event) => (newFrame.question = text(e))}></sl-input>
      <sl-button size="small" disabled={!frameReady(newFrame) || busy} onclick={submitFrame}>Add frame</sl-button>
    </div>
  {/if}
</section>

<sl-dialog
  label={trashing?.kind === 'frame' ? 'Trash this frame?' : 'Trash this item?'}
  open={trashing !== undefined}
  onsl-after-hide={(e: Event) => {
    if (e.target === e.currentTarget) trashing = undefined;
  }}
>
  {trashing?.kind === 'frame' ? trashing.v.entry.name : trashing?.v.entry.title} leaves the prioritization. Its scores stop counting.
  <div slot="footer" class="actions">
    <sl-button onclick={() => (trashing = undefined)}>Keep</sl-button>
    <sl-button variant="danger" onclick={confirmTrash}>Trash</sl-button>
  </div>
</sl-dialog>

<style>
  section {
    margin-bottom: 1.25rem;
  }
  /* The section title: larger and lighter than the bold item and frame names under it. */
  h3 {
    font-size: 1.35rem;
    font-weight: 500;
    letter-spacing: 0.01em;
    margin: 0 0 0.25rem;
    color: var(--sl-color-neutral-900);
  }
  /* The heading of a set of frames: small capitals, so it does not read as a frame. */
  h4 {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    margin: 1rem 0 0.25rem;
    color: var(--sl-color-neutral-600);
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0 0 0.5rem;
  }
  li {
    display: grid;
    grid-template-columns: 1fr 2fr auto;
    gap: 0.5rem;
    align-items: center;
    padding: 0.25rem 0;
    border-bottom: 1px solid var(--sl-color-neutral-200);
  }
  li > .form {
    grid-column: 1 / -1;
  }
  .title {
    font-weight: 600;
  }
  .detail {
    color: var(--sl-color-neutral-600);
  }
  .tools {
    display: flex;
  }
  .form {
    display: grid;
    grid-template-columns: 1fr 2fr auto auto;
    gap: 0.5rem;
    align-items: center;
  }
  .form.frame {
    grid-template-columns: 1fr 1fr 2fr auto auto;
  }
  .hint {
    margin: 0 0 0.5rem;
    color: var(--sl-color-neutral-700);
    font-size: 0.9rem;
  }
  .empty {
    color: var(--sl-color-neutral-600);
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }
  .error {
    color: var(--sl-color-danger-600);
  }
</style>
