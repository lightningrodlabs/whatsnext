<script lang="ts">
  import { FRAME_HEADING_PLACEHOLDER, headings } from '../panes';

  // Picks the heading of a frame from the ones in use, or takes a new one.
  let { value = $bindable(''), options }: { value: string; options: string[] } = $props();

  const NEW = '\u0000new';
  /** True while the person types a new heading. */
  let adding = $state(false);
  // The heading of this frame is always in the list, also before the frame is saved.
  const all = $derived(headings([...options, value]));

  function pick(e: Event) {
    const picked = (e.target as HTMLSelectElement).value;
    if (picked === NEW) {
      adding = true;
      value = '';
    } else value = picked;
  }

  // The field for a new heading takes the cursor when it shows.
  const focus = (node: { focus: () => void }) => void customElements.whenDefined('sl-input').then(() => requestAnimationFrame(() => node.focus()));

  function done() {
    value = value.trim();
    adding = false;
  }
</script>

{#if adding}
  <sl-input
    use:focus
    placeholder={FRAME_HEADING_PLACEHOLDER}
    {value}
    onsl-input={(e: Event) => (value = (e.target as HTMLInputElement).value)}
    onsl-change={done}
    onsl-blur={done}
  ></sl-input>
{:else}
  <select aria-label="Heading" onchange={pick}>
    <option value="" selected={value === ''}>No heading</option>
    {#each all as h (h)}
      <option value={h} selected={h === value}>{h}</option>
    {/each}
    <option value={NEW}>New heading…</option>
  </select>
{/if}

<style>
  select {
    width: 100%;
    height: var(--sl-input-height-medium);
    padding: 0 var(--sl-input-spacing-medium);
    border: 1px solid var(--sl-input-border-color);
    border-radius: var(--sl-input-border-radius-medium);
    background: var(--sl-input-background-color);
    color: var(--sl-input-color);
    font: inherit;
    font-size: var(--sl-input-font-size-medium);
  }
</style>
