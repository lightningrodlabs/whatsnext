<script lang="ts">
  import { templates, type Template } from '../templates';

  let {
    open = $bindable(false),
    onapply,
  }: { open?: boolean; onapply: (template: Template | null) => void } = $props();

  // One click picks a template and closes the dialog.
  function apply(template: Template | null) {
    onapply(template);
    open = false;
  }
</script>

<sl-dialog
  label="Choose a template"
  {open}
  onsl-after-hide={(e: Event) => {
    if (e.target === e.currentTarget) open = false;
  }}
>
  <div class="list">
    {#each templates as template (template.id)}
      <button
        type="button"
        class="card"
        onclick={() => apply(template)}
      >
        <h4>{template.name}</h4>
        <p>{template.description}</p>
        <span class="details">{template.frames.length} frames</span>
      </button>
    {/each}
    <button type="button" class="card" onclick={() => apply(null)}>
      <h4>Blank</h4>
      <p>Start with no frames.</p>
    </button>
  </div>
  <div slot="footer" class="actions">
    <sl-button onclick={() => (open = false)}>Cancel</sl-button>
  </div>
</sl-dialog>

<style>
  .list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 12px;
    border: 1px solid var(--sl-color-neutral-300);
    border-radius: 8px;
    background: var(--sl-color-neutral-0);
    cursor: pointer;
    text-align: left;
    width: 100%;
    font: inherit;
  }
  .card:hover {
    border-color: var(--sl-color-neutral-500);
  }
  .card:hover,
  .card:focus-visible {
    border-color: var(--sl-color-primary-500);
    background: var(--sl-color-primary-50);
  }
  h4 {
    margin: 0 0 4px 0;
    font-size: 14px;
  }
  p {
    margin: 0 0 8px 0;
    font-size: 12px;
    color: var(--sl-color-neutral-600);
  }
  .details {
    font-size: 11px;
    color: var(--sl-color-neutral-500);
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
