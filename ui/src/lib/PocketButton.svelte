<script lang="ts">
  // The round pocket button that Moss tools share: the Moss pocket with a plus.
  // The drawing is copied from Moss's own button (libs/elements/src/elements/wal-to-pocket.ts).
  let { onclick, label = 'Add to pocket' }: { onclick: () => void; label?: string } = $props();
</script>

<button type="button" class="pocket" title={label} aria-label={label} {onclick}>
  <svg viewBox="-116 -74 730 730" fill="none" stroke="currentColor" stroke-width="40" stroke-linejoin="round" aria-hidden="true">
    <path d="M90 175V15H255L355 115V175M255 15V115H355" />
    <path d="M430 345V175H15V480L222 585L296 548" stroke-linecap="round" />
    <path d="M15 262H430" stroke-dasharray="40 34" />
    <path d="M470 430V630M370 530H570" stroke-width="44" stroke-linecap="round" />
  </svg>
</button>

<style>
  .pocket {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 6px;
    border: 1px solid var(--weave-color-border-strong, var(--sl-color-neutral-300));
    border-radius: 50%;
    background: var(--sl-panel-background-color, #fff);
    color: inherit;
    box-shadow: var(--sl-shadow-x-small);
    cursor: pointer;
  }
  .pocket:hover,
  .pocket:focus-visible {
    background: var(--sl-color-neutral-100, #e4e4e4);
  }
  svg {
    display: block;
    width: 1.15rem;
    height: 1.15rem;
  }
</style>
