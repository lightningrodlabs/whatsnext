<script lang="ts">
  import { memberSwitchNote, showMemberSwitches } from '../steward';
  import { untrack } from 'svelte';
  import { getStore } from '../contexts';
  import { canSaveRound, removeRoundQuestion, roundChanges, roundDraft, type RoundDraft } from '../round-edit';
  import type { Round, Versioned } from '../types';

  // The steward's form for a round: title, description, the two switches, and "Remove round".
  // RoundView renders it for stewards only. The rules are in round-edit.ts.
  let {
    round,
    open = $bindable(false),
    onremoved,
  }: { round: Versioned<Round>; open: boolean; onremoved: () => void } = $props();

  const store = getStore();

  let draft: RoundDraft = $state(untrack(() => roundDraft(round.entry)));
  let confirming = $state(false);
  let busy = $state(false);
  let error: string | undefined = $state();

  // Each time the form opens, it starts from the round as it is then.
  let wasOpen = false;
  $effect(() => {
    if (open && !wasOpen) {
      draft = roundDraft(round.entry);
      error = undefined;
    }
    wasOpen = open;
  });

  const ready = $derived(canSaveRound(round.entry, draft));

  const text = (e: Event) => (e.target as HTMLInputElement).value;
  const checked = (e: Event) => (e.target as HTMLInputElement).checked;

  async function write(action: () => Promise<void>): Promise<boolean> {
    if (busy) return false;
    busy = true;
    error = undefined;
    try {
      await action();
      return true;
    } catch (e) {
      error = String(e);
      return false;
    } finally {
      busy = false;
    }
  }

  async function save() {
    if (!ready) return;
    if (await write(() => store.updateRound(round, roundChanges(round.entry, draft)))) open = false;
  }

  // One dialog at a time: the question replaces the form.
  function askRemove() {
    open = false;
    error = undefined;
    confirming = true;
  }

  async function remove() {
    if (await write(() => store.removeRound(round))) {
      confirming = false;
      onremoved();
    }
  }
</script>

<sl-dialog
  label="Edit prioritization"
  {open}
  onsl-after-hide={(e: Event) => {
    if (e.target === e.currentTarget) open = false;
  }}
>
  <div class="fields">
    <sl-input label="Title" value={draft.title} onsl-input={(e: Event) => (draft.title = text(e))}></sl-input>
    <sl-textarea
      label="Description"
      rows="2"
      value={draft.description}
      onsl-input={(e: Event) => (draft.description = text(e))}
    ></sl-textarea>
    {#if showMemberSwitches(store.members)}
    <sl-switch checked={draft.membersAddItems} onsl-change={(e: Event) => (draft.membersAddItems = checked(e))}>
      Members can add items
    </sl-switch>
    <sl-switch checked={draft.membersAddFrames} onsl-change={(e: Event) => (draft.membersAddFrames = checked(e))}>
      Members can add frames
    </sl-switch>
      {#if memberSwitchNote(store.members)}<p class="note">{memberSwitchNote(store.members)}</p>{/if}
    {/if}
    {#if error}
      <p class="error">{error}</p>
    {/if}
  </div>
  <div slot="footer" class="actions">
    <sl-button class="remove" variant="danger" outline disabled={busy} onclick={askRemove}>
      Remove prioritization
    </sl-button>
    <sl-button onclick={() => (open = false)}>Cancel</sl-button>
    <sl-button variant="primary" disabled={!ready || busy} loading={busy} onclick={save}>Save</sl-button>
  </div>
</sl-dialog>

<sl-dialog
  label="Remove prioritization?"
  open={confirming}
  onsl-after-hide={(e: Event) => {
    if (e.target === e.currentTarget) confirming = false;
  }}
>
  {removeRoundQuestion(round.entry.title)}
  {#if error}
    <p class="error">{error}</p>
  {/if}
  <div slot="footer" class="actions">
    <sl-button onclick={() => (confirming = false)}>Cancel</sl-button>
    <sl-button variant="danger" disabled={busy} loading={busy} onclick={remove}>Remove</sl-button>
  </div>
</sl-dialog>

<style>
  .fields {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }
  .remove {
    margin-right: auto;
  }
  .error {
    margin: 0.5rem 0 0;
    color: var(--sl-color-danger-600);
  }
  .note {
    margin: 0;
    color: var(--sl-color-neutral-700);
    font-size: 0.9rem;
  }
</style>
