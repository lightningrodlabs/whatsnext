<script lang="ts">
  import type { ActionHashB64 } from '@holochain/client';
  import { getStore } from '../contexts';
  import { applyTemplate, canCreate, forCreate, type DraftItem } from '../setup';
  import type { Template, TemplateFrame } from '../templates';
  import TemplateSelector from './TemplateSelector.svelte';

  let { oncreated, oncancel }: { oncreated: (roundHash: ActionHashB64) => void; oncancel: () => void } =
    $props();

  const store = getStore();

  let title = $state('');
  let description = $state('');
  let items: DraftItem[] = $state([]);
  let frames: TemplateFrame[] = $state([]);
  let membersAddItems = $state(true);
  let membersAddFrames = $state(false);

  let choosing = $state(false);
  /** A template waiting for the steward to confirm that it replaces the frames. */
  let pending: Template | null | undefined = $state();
  let busy = $state(false);
  let error: string | undefined = $state();

  const ready = $derived(canCreate(title, frames));

  const text = (e: Event) => (e.target as HTMLInputElement).value;

  function onapply(template: Template | null) {
    if (frames.length > 0) pending = template;
    else frames = applyTemplate(template);
  }

  function replaceFrames() {
    if (pending === undefined) return;
    frames = applyTemplate(pending);
    pending = undefined;
  }

  async function create() {
    if (!ready || busy) return;
    busy = true;
    error = undefined;
    try {
      // forCreate builds new plain objects, so no reactive proxy reaches the zome call.
      const draft = forCreate(items, frames);
      const hash = await store.createRound(
        {
          title: title.trim(),
          description: description.trim(),
          stage: 'collect',
          members_add_items: membersAddItems,
          members_add_frames: membersAddFrames,
          trashed: false,
        },
        draft.items,
        draft.frames,
      );
      oncreated(hash);
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }
</script>

<header>
  <h2>New round</h2>
  <sl-button onclick={() => (choosing = true)}>Use a template</sl-button>
</header>

<section>
  <sl-input label="Title" value={title} onsl-input={(e: Event) => (title = text(e))}></sl-input>
  <sl-textarea
    label="Description"
    rows="2"
    value={description}
    onsl-input={(e: Event) => (description = text(e))}
  ></sl-textarea>
</section>

<section>
  <h3>Items</h3>
  {#each items as item, i}
    <div class="row">
      <sl-input placeholder="Title" value={item.title} onsl-input={(e: Event) => (item.title = text(e))}></sl-input>
      <sl-input
        placeholder="Description"
        value={item.description}
        onsl-input={(e: Event) => (item.description = text(e))}
      ></sl-input>
      <sl-icon-button name="trash" label="Remove item" onclick={() => items.splice(i, 1)}></sl-icon-button>
    </div>
  {/each}
  <sl-button size="small" onclick={() => items.push({ title: '', description: '' })}>Add item</sl-button>
</section>

<section>
  <h3>Frames</h3>
  {#each frames as frame, i}
    <div class="row frame">
      <sl-input placeholder="Group" value={frame.group} onsl-input={(e: Event) => (frame.group = text(e))}></sl-input>
      <sl-input placeholder="Name" value={frame.name} onsl-input={(e: Event) => (frame.name = text(e))}></sl-input>
      <sl-input
        placeholder="Question"
        value={frame.question}
        onsl-input={(e: Event) => (frame.question = text(e))}
      ></sl-input>
      <sl-icon-button name="trash" label="Remove frame" onclick={() => frames.splice(i, 1)}></sl-icon-button>
    </div>
  {/each}
  <sl-button size="small" onclick={() => frames.push({ group: '', name: '', question: '' })}>Add frame</sl-button>
</section>

<section>
  <sl-switch
    checked={membersAddItems}
    onsl-change={(e: Event) => (membersAddItems = (e.target as HTMLInputElement).checked)}
  >
    Members can add items
  </sl-switch>
  <sl-switch
    checked={membersAddFrames}
    onsl-change={(e: Event) => (membersAddFrames = (e.target as HTMLInputElement).checked)}
  >
    Members can add frames
  </sl-switch>
</section>

{#if error}
  <p class="error">{error}</p>
{/if}

<footer>
  <sl-button onclick={oncancel}>Cancel</sl-button>
  <sl-button variant="primary" disabled={!ready || busy} loading={busy} onclick={create}>Create</sl-button>
</footer>

<TemplateSelector bind:open={choosing} {onapply} />

<sl-dialog
  label="Replace the frames?"
  open={pending !== undefined}
  onsl-after-hide={(e: Event) => {
    if (e.target === e.currentTarget) pending = undefined;
  }}
>
  The template replaces the frames you entered.
  <div slot="footer" class="actions">
    <sl-button onclick={() => (pending = undefined)}>Keep my frames</sl-button>
    <sl-button variant="primary" onclick={replaceFrames}>Replace</sl-button>
  </div>
</sl-dialog>

<style>
  header,
  footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  footer,
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }
  section {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 1.25rem;
  }
  h3 {
    margin: 0;
    font-size: 1rem;
  }
  .row {
    display: grid;
    grid-template-columns: 1fr 2fr auto;
    gap: 0.5rem;
    align-items: center;
  }
  .row.frame {
    grid-template-columns: 1fr 1fr 2fr auto;
  }
  section > sl-button {
    align-self: flex-start;
  }
  .error {
    color: var(--sl-color-danger-600);
  }
</style>
